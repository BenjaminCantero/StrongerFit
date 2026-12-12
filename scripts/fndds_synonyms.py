#!/usr/bin/env python3
"""Regenerate Spanish FNDDS search aliases from reviewed names; never from sourceName."""
import argparse
import json
import re
import unicodedata
from pathlib import Path

MAPPING = Path(__file__).resolve().parents[1] / 'packages/nutrition-engine/data/fndds-mapping.json'

# Whole words only. Inflected forms are explicit: porotos -> frijoles, not frijols;
# queque must never match inside panqueques. Each alias retains recipe qualifiers.
REGIONAL = [
    ('palta', 'aguacate'), ('porotos', 'frijoles'), ('poroto', 'frijol'),
    ('durazno', 'melocotón'), ('frutilla', 'fresa'), ('betarraga', 'remolacha'),
    ('maní', 'cacahuete'), ('cabritas', 'palomitas de maíz'), ('jugo', 'zumo'),
    ('queque', 'bizcocho'), ('vacuno', 'res'), ('vienesas', 'salchichas'),
    ('fideos integrales', 'pasta integral'), ('fideos', 'pasta'),
    ('hamburguesa', 'burger'), ('wrap', 'tortilla enrollada'),
    ('ñoquis', 'gnocchi'), ('lasaña', 'lasagna'), ('ravioles', 'raviolis'),
    ('tortellini', 'tortelinis'), ('waffle', 'gofre'), ('panqueques', 'tortitas'),
    ('tarta', 'tartaleta'), ('néctar', 'jugo tipo néctar'),
]

# These dishes need a phrase-level alternative, rather than an ingredient swap.
REVIEWED = {
    'café de grano preparado': ['café filtrado'],
    'café turco': ['café a la turca'],
    'café espresso': ['café expreso'],
    'café espresso descafeinado': ['café expreso descafeinado'],
    'café de grano saborizado': ['café de grano con sabor'],
    'café cubano': ['café estilo cubano'],
    'café de grano frío': ['café filtrado frío'],
    'café de grano frío descafeinado': ['café filtrado frío descafeinado'],
    'café de grano descafeinado': ['café filtrado descafeinado'],
    'café con leche': ['café preparado con leche'],
    'café con leche descafeinado': ['café descafeinado con leche'],
    'café envasado listo para beber': ['café embotellado o en lata'],
    'té negro preparado': ['infusión de té negro'],
    'té negro descafeinado': ['infusión de té negro descafeinado'],
    'té verde preparado': ['infusión de té verde'],
    'té verde descafeinado': ['infusión de té verde descafeinado'],
    'té oolong preparado': ['infusión de té oolong'],
    'infusión de hierbas': ['agüita de hierbas'],
    'infusión de hibisco': ['té de hibisco', 'agua de jamaica'],
    'infusión de manzanilla': ['agüita de manzanilla'],
    'té con leche': ['té preparado con leche'],
    'té de jengibre': ['infusión de jengibre'],
    'té con perlas de tapioca': ['té de burbujas', 'boba'],
    'kombucha': ['té fermentado'],
    'limonada reducida en calorías': ['limonada baja en calorías'],
    'sándwich gyro': ['pan pita con carne estilo gyro'],
    'sándwich cubano': ['sándwich estilo cubano'],
    'sándwich club en pan blanco': ['club sándwich en pan blanco'],
    'sándwich club con queso en pan blanco': ['club sándwich con queso en pan blanco'],
    'taco de pollo y queso en tortilla de trigo': ['taco con pollo y queso en tortilla de trigo'],
    'taco de cerdo y queso en tortilla de maíz': ['taco con cerdo y queso en tortilla de maíz'],
    'taco de pollo y queso en tortilla de maíz': ['taco con pollo y queso en tortilla de maíz'],
    'taco de pescado': ['taco con pescado'],
    'taco de queso': ['taco relleno de queso'],
    'burrito de pollo y queso': ['burrito con pollo y queso'],
    'enchilada de pollo': ['enchilada rellena de pollo'],
    'nachos con queso': ['totopos con queso'],
    'quesadilla de queso': ['tortilla rellena de queso'],
    'quesadilla de pollo': ['quesadilla con pollo'],
    'quesadilla de verduras': ['quesadilla con vegetales'],
    'fajita de pollo': ['fajita con pollo'],
    'fajita de camarón': ['fajita con camarones'],
    'fajita de verduras': ['fajita con vegetales'],
    'calzone de queso sin carne': ['pizza cerrada de queso sin carne'],
    'calzone de carne y queso': ['pizza cerrada de carne y queso'],
    'pizza sin queso, masa delgada': ['pizza de masa delgada sin queso'],
    'empanada sin carne (receta usda)': ['empanada vegetariana (receta usda)'],
    'empanada de pollo (receta usda)': ['empanada rellena de pollo (receta usda)'],
    'empanada de pollo y verduras (receta usda)': ['empanada de pollo y vegetales (receta usda)'],
    'empanada dulce de fruta (receta usda)': ['empanada rellena de fruta (receta usda)'],
    'quiche de espinaca sin carne': ['tarta salada de espinaca sin carne'],
    'quiche de queso sin carne': ['tarta salada de queso sin carne'],
    'pad thai con pollo': ['fideos tailandeses con pollo'],
    'arroz cocido con leche': ['arroz preparado con leche'],
    'arroz frito sin carne': ['arroz salteado sin carne'],
    'arroz frito con pollo': ['arroz salteado con pollo'],
    'arroz frito con cerdo': ['arroz salteado con cerdo'],
    'arroz frito con camarón': ['arroz salteado con camarones'],
    'paella con productos del mar': ['paella de mariscos'],
    'arroz con pasas': ['arroz con uvas pasas'],
    'sopa de albóndigas': ['caldo con albóndigas'],
    'sopa de cerdo o jamón': ['caldo de cerdo o jamón'],
    'caldo de carne o ave': ['consomé de carne o ave'],
    'sopa de pollo': ['caldo de pollo'],
    'crema de pollo': ['sopa cremosa de pollo'],
    'sopa de pescado o camarón': ['caldo de pescado o camarones'],
    'sopa de huevo': ['caldo con huevo'],
    'sopa de miso o tofu': ['caldo de miso o tofu'],
    'sopa de arvejas partidas': ['sopa de guisantes partidos'],
    'sopa de lentejas': ['caldo de lentejas'],
    'sopa de lentejas con carne': ['caldo de lentejas con carne'],
    'sopa de arroz': ['caldo con arroz'],
    'sopa de ramen preparada con agua': ['caldo ramen preparado con agua'],
    'sopa de wantán': ['sopa wantan'],
    'sopa de papa': ['sopa de patata'],
    'sopa de brócoli con queso': ['sopa de brócoli y queso'],
    'sopa de zapallo': ['sopa de calabaza'],
    'sopa de tomate': ['caldo de tomate'],
    'crema de tomate': ['sopa cremosa de tomate'],
    'gazpacho': ['sopa fría de tomate'],
    'crema de champiñones': ['sopa cremosa de champiñones'],
    'sopa de cebolla francesa': ['sopa de cebolla estilo francés'],
    'crema de verduras': ['sopa cremosa de verduras'],
    'sopa de verduras': ['sopa de vegetales'],
    'sopa minestrone': ['sopa italiana minestrone'],
    'sopa de verduras con carne': ['sopa de vegetales con carne'],
    'paleta de helado de vainilla cubierta de chocolate': ['helado de vainilla en palito con cobertura de chocolate'],
    'sándwich de helado de vainilla': ['galletas rellenas de helado de vainilla'],
    'sándwich de helado de chocolate': ['galletas rellenas de helado de chocolate'],
    'copa de helado con salsa de chocolate caliente': ['helado en copa con salsa caliente de chocolate'],
    'copa de helado con caramelo': ['helado en copa con salsa de caramelo'],
    'postre de leche de chocolate': ['pudín de chocolate'],
    'budín de pan': ['pudín de pan'],
    'flan': ['flan de leche'],
    'arroz con leche de postre': ['postre de arroz con leche'],
    'sándwich de bistec y queso en pan blanco': ['barros luco', 'barros luco estilo USDA'],
    'pasta con salsa de tomate y carne casera': ['tallarines con salsa', 'tallarines con salsa de pino', 'fideos con pino'],
    'torta selva negra': ['pastel selva negra'],
    'torta de helado': ['pastel de helado'],
    'brazo de reina con mermelada': ['brazo de gitano con mermelada'],
    'torta tres leches': ['pastel tres leches'],
    'brownie sin cobertura': ['bizcocho brownie sin cobertura'],
    'galleta con chips de chocolate': ['galleta con chispas de chocolate'],
    'galleta de chocolate rellena': ['galleta rellena sabor chocolate'],
    'galleta de coco': ['galleta con coco'],
    'galleta de avena': ['galleta con avena'],
    'galleta de avena con pasas': ['galleta de avena con uvas pasas'],
    'galleta de avena con chips de chocolate': ['galleta de avena con chispas de chocolate'],
    'galleta de mantequilla tipo shortbread': ['galleta escocesa de mantequilla'],
    'galleta maría': ['galleta tipo maría'],
    'galleta wafer': ['galleta de barquillo'],
    'galleta de vainilla rellena': ['galleta rellena sabor vainilla'],
    'galleta sin gluten': ['galleta libre de gluten'],
    'pie de limón con merengue': ['tarta de limón con merengue'],
    'tostadas francesas': ['torrijas'],
    'crepe simple': ['crepa simple'],
}


def normalize(text):
    return ' '.join(''.join(c for c in unicodedata.normalize('NFD', text.casefold())
                            if unicodedata.category(c) != 'Mn').split())


def validate_synonyms(name, source_name, synonyms):
    if not isinstance(synonyms, list) or not synonyms:
        raise ValueError('Spanish search synonyms required')
    seen = {normalize(name), normalize(source_name)}
    for alias in synonyms:
        if not isinstance(alias, str) or not alias.strip():
            raise ValueError('empty synonym')
        key = normalize(alias)
        if key in seen:
            raise ValueError('duplicate synonym, name or sourceName')
        if re.search(r'\b(?:con de|de de|frijols|panbizcochos|pasta integrales)\b', key) or re.search(r'\b(\w+)(?:\W+\1)\b', key):
            raise ValueError(f'malformed synonym: {alias}')
        seen.add(key)


def synonyms_for(name):
    text = name.lower()
    aliases = list(REVIEWED.get(text, []))
    for original, alternative in REGIONAL:
        pattern = rf'\b{original}\b'
        # The longer agreement-aware rule owns this phrase.
        if original == 'fideos' and 'fideos integrales' in text:
            continue
        if re.search(pattern, text):
            aliases.append(re.sub(pattern, alternative, text))
    if text.startswith('sándwich de ') and not text.startswith('sándwich de helado'):
        aliases.append('pan con ' + text.removeprefix('sándwich de '))
    for prefix, alternative in [
        ('café latte', 'latte'), ('café moca', 'café con chocolate tipo moca'),
        ('café instantáneo', 'café soluble'), ('capuchino', 'café capuchino'),
        ('té negro helado', 'té negro frío'), ('té verde helado', 'té verde frío'),
        ('bebida cola', 'gaseosa cola'), ('bebida gaseosa', 'gaseosa'),
        ('bebida ginger ale', 'gaseosa de jengibre'), ('batido', 'licuado'),
        ('pizza de', 'pizza con'), ('pasta con', 'fideos con'),
        ('helado de', 'helado sabor'), ('cono de helado de', 'cucurucho de helado de'),
    ]:
        if text.startswith(prefix):
            aliases.append(alternative + text[len(prefix):])
    if text.startswith('café macchiato'):
        aliases.append('café cortado' + (' endulzado' if 'endulzado' in text else ''))
    if text.startswith('café') and 'blanqueador' in text:
        aliases.append(text.replace('blanqueador', 'crema para café'))
    if text in ['café con azúcar', 'café con endulzante']:
        aliases.append(text.replace('café con', 'café preparado con'))
    if text.startswith('hot dog'):
        aliases.append(text.replace('hot dog', 'hotdog'))
        aliases.append(text.replace('hot dog', 'completo base sin agregados'))
    if text.startswith('avena'):
        aliases.append(text.replace('avena', 'cereal de avena', 1))
    # Keep insertion order, but collapse accent/case/space variants as search does.
    unique = {}
    for alias in aliases:
        if normalize(alias) != normalize(name):
            unique.setdefault(normalize(alias), alias)
    result = list(unique.values())
    validate_synonyms(name, '', result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    rows = json.loads(MAPPING.read_text())
    for row in rows:
        row['synonyms'] = synonyms_for(row['name'])
        validate_synonyms(row['name'], row['sourceName'], row['synonyms'])
    output = json.dumps(rows, ensure_ascii=False, indent=2) + '\n'
    if args.check:
        if MAPPING.read_text() != output:
            raise SystemExit('FNDDS synonyms are stale; run python3 scripts/fndds_synonyms.py')
    else:
        MAPPING.write_text(output)
    print(f'{len(rows)} Spanish synonym lists checked' if args.check else f'{len(rows)} Spanish synonym lists generated')


if __name__ == '__main__':
    main()
