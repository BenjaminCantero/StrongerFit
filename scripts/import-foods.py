#!/usr/bin/env python3
"""Offline, deterministic USDA SR Legacy CSV + FNDDS JSON import. Standard library only."""
import argparse
import csv
import hashlib
import json
import math
import re
from pathlib import Path

from fndds_synonyms import validate_synonyms

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'packages/nutrition-engine/data'
OUTPUT = ROOT / 'packages/nutrition-engine/src/foods.generated.ts'
ROLES = {'protein', 'dairy', 'carb', 'veg', 'fruit', 'fat'}
MEALS = {'breakfast', 'lunch', 'snack', 'dinner'}
DATE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
# Porciones caseras: USDA publica casi todas las medidas como texto libre en `modifier` (con
# measure_unit_id 9999, «undetermined»). Solo se traduce lo que esta tabla reconoce con certeza;
# el resto (oz, lb, g, envases, cortes con descripciones propias) se descarta. El orden fija la
# prioridad cuando un alimento tiene más de MAX_PORTIONS medidas.
MAX_PORTIONS = 4
MAX_PORTION_GRAMS = 2000
UNDETERMINED_UNIT = '9999'
SIZES = {'small': 'chica', 'medium': 'mediana', 'large': 'grande'}
PORTION_RULES = [
    (re.compile(r'^(?:small|medium|large)(?: \(.*\))?$'), lambda m: f"1 unidad {SIZES[m.group(0).split(' ')[0]]}"),
    (re.compile(r'^cup(?: \(8 fl oz\))?$'), lambda m: '1 taza'),
    (re.compile(r'^(?:tbsp|tablespoon)$'), lambda m: '1 cucharada'),
    (re.compile(r'^slice(?: \(1 oz\))?$'), lambda m: '1 rebanada'),
    (re.compile(r'^cup,? (?:sliced|slices)$'), lambda m: '1 taza en rodajas'),
    (re.compile(r'^cup,? (?:chopped|chopped or diced)$'), lambda m: '1 taza picada'),
    (re.compile(r'^cup,? (?:diced|cubes)$'), lambda m: '1 taza en cubos'),
    (re.compile(r'^cup,? shredded$'), lambda m: '1 taza rallada'),
    (re.compile(r'^fillet$'), lambda m: '1 filete'),
    (re.compile(r'^ear, (small|medium|large)\b.*$'), lambda m: f"1 choclo {SIZES[m.group(1)]}"),
    (re.compile(r'^head(?: \(.*\))?$'), lambda m: '1 cabeza'),
    (re.compile(r'^leaf$'), lambda m: '1 hoja'),
    (re.compile(r'^slice, thin$'), lambda m: '1 rebanada delgada'),
    (re.compile(r'^tsp$'), lambda m: '1 cucharadita'),
]
TAGS = {'gluten', 'lactosa', 'lacteo', 'frutos-secos', 'mani', 'huevo', 'pescado', 'mariscos', 'soya', 'carne', 'animal'}


def read_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def translate_portion(modifier):
    """Devuelve (prioridad, etiqueta en español) o None si la medida no se traduce con certeza."""
    text = modifier.strip().lower()
    for rank, (pattern, label) in enumerate(PORTION_RULES):
        match = pattern.match(text)
        if match:
            return rank, label(match)
    return None


def build_portions(rows, wanted):
    """Porciones por alimento: etiqueta única, máximo MAX_PORTIONS, ordenadas por gramos."""
    found = {fid: {} for fid in wanted}
    # Orden explícito: el resultado no depende del orden de las filas del CSV.
    for row in sorted(rows, key=lambda r: (int(r['fdc_id']), int(r['seq_num'] or 0), int(r['id']))):
        fid = int(row['fdc_id'])
        if fid not in wanted or row['measure_unit_id'] != UNDETERMINED_UNIT:
            continue
        translated = translate_portion(row['modifier'])
        try:
            amount, weight = float(row['amount']), float(row['gram_weight'])
        except ValueError:
            continue
        if not translated or not (math.isfinite(amount) and math.isfinite(weight)) or amount <= 0 or weight <= 0:
            continue
        # La etiqueta describe una unidad: «3 tbsp = 45 g» aporta 15 g por cucharada.
        grams = round(weight / amount, 1)
        if grams <= MAX_PORTION_GRAMS:
            found[fid].setdefault(translated[1], (translated[0], int(grams) if grams == int(grams) else grams))
    result = {}
    for fid, options in found.items():
        best = sorted(options.items(), key=lambda item: (item[1][0], item[0]))[:MAX_PORTIONS]
        result[fid] = [{'label': label, 'grams': grams} for label, (_, grams) in sorted(best, key=lambda item: (item[1][1], item[0]))]
    return result


def import_catalog(directory, mapping, own, manifest):
    # Pin bytes as well as release name: USDA sometimes corrects historical archives.
    for filename, expected in manifest['sha256'].items():
        actual = hashlib.sha256((directory / filename).read_bytes()).hexdigest()
        if actual != expected:
            raise ValueError(f'{filename}: SHA-256 mismatch; review source before updating manifest')
    definitions = {row['id']: row for row in read_csv(directory / 'nutrient.csv')}
    for field, spec in manifest['nutrients'].items():
        row = definitions.get(spec['id'], {})
        if (row.get('name'), row.get('unit_name')) != (spec['name'], spec['unit']):
            raise ValueError(f'{field}: unexpected USDA nutrient definition/unit')
    source = {int(row['fdc_id']): row for row in read_csv(directory / 'food.csv')}
    ids = [row['id'] for row in mapping + own]
    if len(ids) != len(set(ids)):
        raise ValueError('Duplicate internal IDs')
    fdc_ids = [row['fdcId'] for row in mapping]
    if len(fdc_ids) != len(set(fdc_ids)):
        raise ValueError('Duplicate FDC IDs')
    for row in mapping + own:
        if row['role'] not in ROLES or not row['meals'] or not set(row['meals']) <= MEALS or not set(row['tags']) <= TAGS:
            raise ValueError(f"{row['id']}: invalid curation")
        if not set(row['pairingIds']) <= set(ids):
            raise ValueError(f"{row['id']}: unknown pairing")
        if any(not isinstance(row[k], (int, float)) or not math.isfinite(row[k]) or row[k] <= 0 for k in ['servingGrams', 'defaultGrams']):
            raise ValueError(f"{row['id']}: invalid portion")
        tags = set(row['tags'])
        if ('lactosa' in tags and 'lacteo' not in tags) or (tags & {'lacteo', 'huevo', 'carne', 'pescado', 'mariscos'} and 'animal' not in tags):
            raise ValueError(f"{row['id']}: inconsistent restriction tags")
    wanted = set(fdc_ids)
    nutrient_fields = {spec['id']: field for field, spec in manifest['nutrients'].items()}
    values = {fid: {} for fid in wanted}
    for row in read_csv(directory / 'food_nutrient.csv'):
        fid = int(row['fdc_id'])
        field = nutrient_fields.get(row['nutrient_id'])
        if fid not in wanted or field is None:
            continue
        if field in values[fid]:
            raise ValueError(f'{fid}: duplicate nutrient {field}')
        # Empty is missing, never zero. Zero itself is a valid measured value.
        amount = row['amount'].strip()
        values[fid][field] = float(amount) if amount else None
    portions = build_portions(read_csv(directory / 'food_portion.csv'), wanted)
    catalog, excluded = [], []
    for row in mapping:
        fid = row['fdcId']
        original = source.get(fid)
        if not original or original['data_type'] != 'sr_legacy_food' or row['dataset'] != 'SR Legacy' or original['description'] != row['usdaDescription']:
            raise ValueError(f'{fid}: missing food, wrong dataset or changed description')
        nutrients = values[fid]
        missing = [field for field in nutrient_fields.values() if nutrients.get(field) is None or not math.isfinite(nutrients[field]) or nutrients[field] < 0]
        if missing:
            excluded.append({'id': row['id'], 'fdcId': fid, 'missing': missing})
            continue
        # Fecha de importación por ítem: opcional, cae al manifiesto si falta.
        imported_at = row.get('importedAt', manifest['importedAt'])
        if not isinstance(imported_at, str) or not DATE.match(imported_at):
            raise ValueError(f"{row['id']}: importedAt must be YYYY-MM-DD")
        food = {key: value for key, value in row.items() if key not in {'fdcId', 'dataset', 'usdaDescription', 'importedAt'}}
        food.update(sourceName=original['description'], per100g={key: nutrients[key] for key in manifest['nutrients']}, portions=portions[fid], verified=True, provenance={
            'source': 'USDA FoodData Central', 'fdcId': fid, 'dataset': 'SR Legacy',
            'version': manifest['release'], 'license': 'CC0-1.0', 'importedAt': imported_at,
        })
        catalog.append(food)
    for row in own:
        if row.get('verified') is not False or row.get('provenance', {}).get('source') != 'StrongerFit' or not row['provenance'].get('reason'):
            raise ValueError('Local food must explicitly remain unverified')
        if row.get('portions') != []:
            raise ValueError(f"{row['id']}: local food must declare empty portions")
    catalog.extend(own)
    # Preserve original order (and initial selection) while remaining independent of CSV order.
    order = {fid: index for index, fid in enumerate(manifest['originalIds'])}
    catalog.sort(key=lambda food: (order.get(food['id'], len(order)), food['id']))
    # Pairings to excluded foods must not leak dangling references into the UI.
    available = {food['id'] for food in catalog}
    for food in catalog:
        food['pairingIds'] = [fid for fid in food['pairingIds'] if fid in available]
    return catalog, excluded


def import_fndds(path, mapping, manifest, existing):
    """Only reviewed identities/portions; nutrient amounts always come from the pinned JSON."""
    if (manifest['dataset'], manifest['release'], manifest['license']) != ('Survey (FNDDS)', '2021-2023', 'CC0-1.0') or not DATE.match(manifest['importedAt']):
        raise ValueError('FNDDS: unexpected release, license or importedAt')
    if hashlib.sha256(path.read_bytes()).hexdigest() != manifest['sha256'][path.name]:
        raise ValueError('FNDDS: SHA-256 mismatch; review source before updating manifest')
    source = {food['fdcId']: food for food in json.loads(path.read_text())['SurveyFoods']}
    ids = {food['id'] for food in existing}
    fdc_ids = {food['provenance'].get('fdcId') for food in existing}
    names = {food['name'].casefold() for food in existing}
    catalog, excluded = [], []
    for row in sorted(mapping, key=lambda food: food['id']):
        fid = row['fdcId']
        if row['id'] in ids or fid in fdc_ids or row['name'].casefold() in names:
            raise ValueError(f'{fid}: duplicate identity or concept')
        ids.add(row['id'])
        fdc_ids.add(fid)
        names.add(row['name'].casefold())
        original = source.get(fid)
        if not original or original['dataType'] != 'Survey (FNDDS)' or original['description'] != row['sourceName']:
            raise ValueError(f'{fid}: missing food, wrong dataset or changed description')
        if (original['startDate'], original['endDate']) != ('1/1/2021', '12/31/2023'):
            raise ValueError(f'{fid}: wrong FNDDS survey version')
        if not row['name'].strip():
            raise ValueError(f'{fid}: Spanish name and search synonyms required')
        try:
            validate_synonyms(row['name'], row['sourceName'], row['synonyms'])
        except ValueError as error:
            raise ValueError(f'{fid}: {error}') from error
        if row['role'] not in ROLES or row['category'] not in {'beverage', 'mixed', 'dessert', 'veg'} or not row['meals'] or not set(row['meals']) <= MEALS or not set(row['tags']) <= TAGS:
            raise ValueError(f'{fid}: invalid curation')
        if row['pairingIds']:
            raise ValueError(f'{fid}: FNDDS diary dishes must not add ingredient pairings')
        tags = set(row['tags'])
        if ('lactosa' in tags and 'lacteo' not in tags) or (tags & {'lacteo', 'huevo', 'carne', 'pescado', 'mariscos'} and 'animal' not in tags):
            raise ValueError(f'{fid}: inconsistent restriction tags')
        nutrients = {}
        for field, spec in manifest['nutrients'].items():
            matches = [n for n in original['foodNutrients'] if str(n['nutrient']['id']) == spec['id']]
            if len(matches) > 1:
                raise ValueError(f'{fid}: duplicate nutrient {field}')
            if matches:
                nutrient = matches[0]['nutrient']
                if (nutrient['name'], nutrient['unitName'].upper()) != (spec['name'], spec['unit']):
                    raise ValueError(f'{fid}: unexpected nutrient definition/unit')
                nutrients[field] = matches[0].get('amount')
        missing = [field for field in manifest['nutrients'] if not isinstance(nutrients.get(field), (int, float)) or not math.isfinite(nutrients[field]) or nutrients[field] < 0]
        if missing:
            excluded.append({'id': row['id'], 'fdcId': fid, 'missing': missing})
            continue
        if nutrients['kcal'] > 950 or any(nutrients[k] > 100 for k in ['protein', 'carbs', 'fat']) or sum(nutrients[k] for k in ['protein', 'carbs', 'fat']) > 101:
            raise ValueError(f'{fid}: implausible nutrients')
        portions = []
        originals = {p['id']: p for p in original['foodPortions']}
        for portion in row['portionMapping']:
            src = originals.get(portion['sourceId'])
            if not src or src['portionDescription'] != portion['sourceDescription'] or src['measureUnit']['id'] != 9999:
                raise ValueError(f'{fid}: changed portion identity')
            multiplier = portion.get('multiplier', 1)
            # USDA's US cup = 8 US fluid ounces. Use only the explicit no-ice liquid weight.
            if multiplier != 1 and not (multiplier == 8 and portion['sourceDescription'] == '1 fl oz (no ice)' and portion['label'] == '1 taza'):
                raise ValueError(f'{fid}: unreviewed portion conversion')
            grams = round(src['gramWeight'] * multiplier, 2)
            if not re.match(r'^1 [a-záéíóúñ ]+$', portion['label']) or not isinstance(grams, (float, int)) or not math.isfinite(grams) or not 0 < grams <= MAX_PORTION_GRAMS:
                raise ValueError(f'{fid}: invalid portion')
            portions.append({'label': portion['label'], 'grams': grams})
        if not 1 <= len(portions) <= MAX_PORTIONS or len({p['label'] for p in portions}) != len(portions):
            raise ValueError(f'{fid}: reviewed household portions required')
        portions.sort(key=lambda p: (p['grams'], p['label']))
        if not any(p['grams'] == row['defaultGrams'] for p in portions) or row['servingGrams'] != row['defaultGrams']:
            raise ValueError(f'{fid}: default must be a reviewed source portion')
        food = {key: value for key, value in row.items() if key not in {'fdcId', 'portionMapping'}}
        food.update(per100g=nutrients, portions=portions, verified=True, planningEligible=False, provenance={
            'source': 'USDA FoodData Central', 'fdcId': fid, 'dataset': 'FNDDS',
            'version': manifest['release'], 'license': 'CC0-1.0', 'importedAt': manifest['importedAt'],
        })
        catalog.append(food)
    return catalog, excluded


def import_recipes(document, existing):
    """Compute recipes from catalog ingredients and declared cooked edible yield.

    Ingredient grams use the state named in the catalog (raw or cooked). Water
    and absorbed oil must be ingredients, never an invisible nutrient correction.
    Recipes cannot depend on recipes: a single pass remains auditable.
    """
    if (document['source'], document['dataset'], document['license']) != ('StrongerFit', 'Recetas chilenas', 'CC0-1.0') or not DATE.fullmatch(document['importedAt']) or not document['version']:
        raise ValueError('Recipes: invalid release metadata')
    by_id = {food['id']: food for food in existing}
    ids, names = set(by_id), {food['name'].casefold() for food in existing}
    catalog = []

    def positive(value):
        return type(value) in (int, float) and math.isfinite(value) and value > 0

    for row in sorted(document['recipes'], key=lambda recipe: recipe['id']):
        rid = row['id']
        if set(row) != {'id', 'name', 'synonyms', 'category', 'role', 'meals', 'ingredients', 'yield', 'portion', 'comment'}:
            raise ValueError(f'{rid}: unexpected recipe fields; nutrients must be computed')
        if rid in ids or row['name'].casefold() in names:
            raise ValueError(f'{rid}: duplicate recipe identity or concept')
        ids.add(rid)
        names.add(row['name'].casefold())
        if not row['comment'].strip() or not row['name'].strip() or not row['synonyms'] or row['role'] not in ROLES or row['category'] not in ROLES | {'mixed', 'dessert', 'beverage'} or not row['meals'] or not set(row['meals']) <= MEALS:
            raise ValueError(f'{rid}: invalid recipe curation')
        yield_grams, servings = row['yield']['cookedGrams'], row['yield']['servings']
        portion = row['portion']
        if not all(positive(value) for value in [yield_grams, servings, portion['grams']]) or portion['grams'] > min(yield_grams, MAX_PORTION_GRAMS) or abs(portion['grams'] * servings - yield_grams) > servings * .01 or not re.fullmatch(r'1 [a-záéíóúñ ]+', portion['label']):
            raise ValueError(f'{rid}: invalid recipe yield or portion')
        ingredients = row['ingredients']
        if not ingredients or len({item['foodId'] for item in ingredients}) != len(ingredients):
            raise ValueError(f'{rid}: empty or duplicate ingredients')
        nutrients = {key: 0 for key in ['kcal', 'protein', 'carbs', 'fat']}
        tags = set()
        for item in ingredients:
            food = by_id.get(item['foodId'])
            if not food or food.get('provenance', {}).get('estimated') or not positive(item['grams']) or set(item) != {'foodId', 'grams'}:
                raise ValueError(f'{rid}: unknown ingredient or invalid grams')
            for key in nutrients:
                nutrients[key] += food['per100g'][key] * item['grams'] / yield_grams
            tags.update(food['tags'])
        # All water added is declared; cooked yield may only lose mass.
        if yield_grams > sum(item['grams'] for item in ingredients) + 0.01:
            raise ValueError(f'{rid}: yield exceeds ingredient mass; declare water')
        energy = nutrients['protein'] * 4 + nutrients['carbs'] * 4 + nutrients['fat'] * 9
        if not 5 <= nutrients['kcal'] <= 650 or any(not math.isfinite(v) or v < 0 for v in nutrients.values()) or sum(nutrients[k] for k in ['protein', 'carbs', 'fat']) > 100 or abs(energy - nutrients['kcal']) > max(20, nutrients['kcal'] * .2):
            raise ValueError(f'{rid}: implausible recipe nutrients')
        catalog.append({
            'id': rid, 'name': row['name'], 'synonyms': row['synonyms'],
            'role': row['role'], 'category': row['category'], 'meals': row['meals'],
            'tags': sorted(tags), 'pairingIds': [], 'portions': [portion],
            'servingGrams': portion['grams'], 'defaultGrams': portion['grams'],
            'per100g': {key: round(value, 6) for key, value in nutrients.items()},
            'verified': False, 'planningEligible': False,
            'provenance': {key: document[key] for key in ['source', 'dataset', 'version', 'license', 'importedAt']} | {
                'estimated': True, 'ingredients': ingredients, 'yield': row['yield'],
                'reason': row['comment'],
            },
        })
    return catalog


def render(catalog):
    return ('// Generated by scripts/import-foods.py. Do not edit.\n'
            "import type { CatalogFood } from './foods';\n\n"
            'export const foodCatalog: CatalogFood[] = ' + json.dumps(catalog, ensure_ascii=False, indent=2, allow_nan=False) + ';\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='Unzipped official SR Legacy CSV directory')
    parser.add_argument('--fndds', type=Path, required=True, help='Official surveyDownload.json (FNDDS 2021-2023)')
    parser.add_argument('--check', action='store_true', help='Compare bytes without modifying files')
    args = parser.parse_args()
    mapping, own, manifest = [json.loads((DATA / name).read_text()) for name in ['food-mapping.json', 'unverified-foods.json', 'usda-release.json']]
    catalog, excluded = import_catalog(args.directory, mapping, own, manifest)
    fndds_mapping, fndds_manifest = [json.loads((DATA / name).read_text()) for name in ['fndds-mapping.json', 'fndds-release.json']]
    added, fndds_excluded = import_fndds(args.fndds, fndds_mapping, fndds_manifest, catalog)
    catalog.extend(added)
    recipes = json.loads((DATA / 'chilean-recipes.json').read_text())
    catalog.extend(import_recipes(recipes, catalog))
    excluded.extend(fndds_excluded)
    outputs = {OUTPUT: render(catalog), DATA / 'import-report.json': json.dumps({'excluded': excluded}, ensure_ascii=False, indent=2) + '\n'}
    for path, value in outputs.items():
        if args.check:
            if not path.exists() or path.read_bytes() != value.encode('utf-8'):
                raise ValueError(f'{path}: regeneration differs')
        else:
            path.write_bytes(value.encode('utf-8'))
    print(f'{len(catalog)} foods; {len(excluded)} excluded for incomplete nutrients')
    for row in excluded:
        print(json.dumps(row))


if __name__ == '__main__':
    main()
