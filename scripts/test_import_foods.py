"""Synthetic CSV fixtures exercise import failure modes; never feed the catalog."""
import copy
import csv
import hashlib
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('import_foods', Path(__file__).with_name('import-foods.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ImportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.mapping = [{'id': 'fixture', 'fdcId': 1, 'dataset': 'SR Legacy', 'usdaDescription': 'Fixture',
                         'name': 'Prueba', 'role': 'protein', 'meals': ['lunch'], 'tags': [],
                         'servingGrams': 100, 'defaultGrams': 100, 'pairingIds': []}]
        self.manifest = {'release': 'test', 'importedAt': '2026-11-09', 'originalIds': [], 'sha256': {},
                         'nutrients': {'kcal': {'id': '1008', 'name': 'Energy', 'unit': 'KCAL'},
                                       'protein': {'id': '1003', 'name': 'Protein', 'unit': 'G'},
                                       'carbs': {'id': '1005', 'name': 'Carbohydrate, by difference', 'unit': 'G'},
                                       'fat': {'id': '1004', 'name': 'Total lipid (fat)', 'unit': 'G'}}}
        self.write('food.csv', ['fdc_id', 'description', 'data_type'], [[1, 'Fixture', 'sr_legacy_food']])
        self.definitions = [[v['id'], v['name'], v['unit']] for v in self.manifest['nutrients'].values()]
        self.write('nutrient.csv', ['id', 'name', 'unit_name'], self.definitions)
        self.values = [[1, '1008', 80], [1, '1003', 20], [1, '1005', 0], [1, '1004', 0], [1, '1062', 335]]
        self.write_values()
        self.portions = []
        self.write_portions()

    def write(self, name, headers, rows):
        path = self.directory / name
        with path.open('w', newline='') as stream:
            writer = csv.writer(stream)
            writer.writerow(headers)
            writer.writerows(rows)
        self.manifest['sha256'][name] = hashlib.sha256(path.read_bytes()).hexdigest()

    def write_values(self):
        self.write('food_nutrient.csv', ['fdc_id', 'nutrient_id', 'amount'], self.values)

    def write_portions(self):
        # Fila: (id, fdc_id, seq_num, amount, modifier, gram_weight). La unidad es siempre «undetermined».
        rows = [[r[0], r[1], r[2], r[3], '9999', '', r[4], r[5]] for r in self.portions]
        self.write('food_portion.csv', ['id', 'fdc_id', 'seq_num', 'amount', 'measure_unit_id', 'portion_description', 'modifier', 'gram_weight'], rows)

    def run_import(self):
        return module.import_catalog(self.directory, self.mapping, [], self.manifest)

    def test_kcal_not_kj_and_zero_is_valid(self):
        foods, excluded = self.run_import()
        self.assertEqual(excluded, [])
        self.assertEqual(foods[0]['per100g'], {'kcal': 80, 'protein': 20, 'carbs': 0, 'fat': 0})
        self.assertEqual(foods[0]['provenance']['fdcId'], 1)

    def test_each_missing_or_invalid_macro_excludes_food(self):
        initial = copy.deepcopy(self.values)
        for index in range(4):
            for value in ['', 'nan', '-1']:
                self.values = copy.deepcopy(initial)
                self.values[index][2] = value
                self.write_values()
                foods, excluded = self.run_import()
                self.assertEqual(foods, [])
                self.assertEqual(len(excluded), 1)
            self.values = [row for i, row in enumerate(initial) if i != index]
            self.write_values()
            self.assertEqual(self.run_import()[0], [])

    def test_rejects_kj_definition_in_kcal_field(self):
        self.definitions[0][2] = 'kJ'
        self.write('nutrient.csv', ['id', 'name', 'unit_name'], self.definitions)
        with self.assertRaisesRegex(ValueError, 'definition/unit'):
            self.run_import()

    def test_byte_determinism_independent_of_csv_order(self):
        first = module.render(self.run_import()[0]).encode()
        self.values.reverse()
        self.write_values()
        self.assertEqual(first, module.render(self.run_import()[0]).encode())

    def test_rejects_unreviewed_source_change(self):
        with (self.directory / 'food.csv').open('a') as stream:
            stream.write('\n')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            self.run_import()

    def test_rejects_duplicate_ids_and_changed_food_identity(self):
        self.mapping.append(copy.deepcopy(self.mapping[0]))
        with self.assertRaisesRegex(ValueError, 'Duplicate internal'):
            self.run_import()
        self.mapping.pop()
        self.mapping[0]['usdaDescription'] = 'Another food'
        with self.assertRaisesRegex(ValueError, 'changed description'):
            self.run_import()

    def test_per_item_imported_at(self):
        self.assertEqual(self.run_import()[0][0]['provenance']['importedAt'], '2026-11-09')
        self.mapping[0]['importedAt'] = '2026-11-26'
        food = self.run_import()[0][0]
        self.assertEqual(food['provenance']['importedAt'], '2026-11-26')
        self.assertNotIn('importedAt', food)

    def test_rejects_invalid_imported_at(self):
        for bad in ['26-11-2026', '2026-11-26T00:00', '', None, 20261126]:
            self.mapping[0]['importedAt'] = bad
            with self.assertRaisesRegex(ValueError, 'importedAt'):
                self.run_import()

    def test_portions_translated_deduplicated_and_sorted(self):
        self.portions = [
            [1, 1, 1, 1, 'cup', 240], [2, 1, 2, 1, 'tbsp', 15], [3, 1, 3, 1, 'medium (2-1/2" dia)', 182],
            [4, 1, 4, 3, 'tbsp', 48], [5, 1, 5, 1, 'oz', 28.35], [6, 1, 6, 1, 'lb', 453.6], [7, 1, 7, 1, 'g', 1],
            [8, 1, 8, 1, 'NLEA serving', 100], [9, 1, 9, 1, 'package (6 oz)', 170],
        ]
        self.write_portions()
        self.assertEqual(self.run_import()[0][0]['portions'], [
            {'label': '1 cucharada', 'grams': 15}, {'label': '1 unidad mediana', 'grams': 182}, {'label': '1 taza', 'grams': 240}])

    def test_portions_limited_to_four_by_priority_then_sorted_by_grams(self):
        self.portions = [[1, 1, 1, 1, 'tsp', 5], [2, 1, 2, 1, 'slice', 30], [3, 1, 3, 1, 'tbsp', 15], [4, 1, 4, 1, 'cup', 240],
                         [5, 1, 5, 1, 'large', 300], [6, 1, 6, 1, 'small', 100]]
        self.write_portions()
        # Prioridad: tamaños, taza, cucharada (rebanada y cucharadita quedan fuera); salida ordenada por gramos.
        self.assertEqual(self.run_import()[0][0]['portions'], [
            {'label': '1 cucharada', 'grams': 15}, {'label': '1 unidad chica', 'grams': 100},
            {'label': '1 taza', 'grams': 240}, {'label': '1 unidad grande', 'grams': 300}])

    def test_untranslatable_or_invalid_portions_are_dropped(self):
        self.portions = [[1, 1, 1, 1, 'fl oz', 30], [2, 1, 2, 1, 'cubic inch', 16], [3, 1, 3, 1, 'cup', 0], [4, 1, 4, 0, 'cup', 240],
                         [5, 1, 5, 1, 'cup', 'nan'], [6, 1, 6, 1, 'cup', 99999], [7, 1, 7, 1, 'cup, cooked', 200]]
        self.write_portions()
        self.assertEqual(self.run_import()[0][0]['portions'], [])

    def test_non_undetermined_measure_unit_is_ignored(self):
        self.portions = [[1, 1, 1, 1, 'cup', 240]]
        self.write_portions()
        path = self.directory / 'food_portion.csv'
        path.write_text(path.read_text().replace(',9999,', ',1000,'))
        self.manifest['sha256']['food_portion.csv'] = hashlib.sha256(path.read_bytes()).hexdigest()
        self.assertEqual(self.run_import()[0][0]['portions'], [])

    def test_portions_independent_of_csv_order_and_duplicates_keep_first(self):
        self.portions = [[1, 1, 1, 1, 'cup', 240], [2, 1, 2, 1, 'cup', 250], [3, 1, 3, 1, 'tbsp', 15]]
        self.write_portions()
        first = module.render(self.run_import()[0]).encode()
        self.portions.reverse()
        self.write_portions()
        again = self.run_import()[0]
        self.assertEqual(first, module.render(again).encode())
        self.assertEqual(again[0]['portions'], [{'label': '1 cucharada', 'grams': 15}, {'label': '1 taza', 'grams': 240}])

    def test_rejects_changed_portion_file(self):
        with (self.directory / 'food_portion.csv').open('a') as stream:
            stream.write('\n')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            self.run_import()

    def test_local_food_must_declare_empty_portions(self):
        own = {'id': 'own', 'name': 'Propio', 'role': 'carb', 'meals': ['lunch'], 'tags': [], 'servingGrams': 50, 'defaultGrams': 50,
               'pairingIds': [], 'per100g': {'kcal': 1, 'protein': 1, 'carbs': 1, 'fat': 1}, 'verified': False,
               'provenance': {'source': 'StrongerFit', 'reason': 'sin fuente'}}
        with self.assertRaisesRegex(ValueError, 'empty portions'):
            module.import_catalog(self.directory, self.mapping, [own], self.manifest)
        own['portions'] = []
        self.assertEqual(module.import_catalog(self.directory, self.mapping, [own], self.manifest)[0][-1]['portions'], [])


class FnddsImportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'surveyDownload.json'
        self.manifest = json.loads((module.DATA / 'fndds-release.json').read_text())
        self.mapping = [{'id': 'fndds-fixture', 'fdcId': 1, 'sourceName': 'Coffee, cafe con leche',
                         'name': 'Café con leche', 'synonyms': ['café preparado con leche'], 'category': 'beverage',
                         'role': 'carb', 'meals': ['breakfast'], 'tags': ['lacteo', 'lactosa', 'animal'],
                         'servingGrams': 248, 'defaultGrams': 248, 'pairingIds': [],
                         'portionMapping': [{'sourceId': 10, 'sourceDescription': '1 cup', 'label': '1 taza'}]}]
        self.food = {'fdcId': 1, 'dataType': 'Survey (FNDDS)', 'description': 'Coffee, cafe con leche',
                     'startDate': '1/1/2021', 'endDate': '12/31/2023',
                     'foodNutrients': [{'nutrient': {'id': int(s['id']), 'name': s['name'], 'unitName': s['unit'].lower()}, 'amount': v}
                                       for s, v in zip(self.manifest['nutrients'].values(), [40, 1.67, 5.63, 1.13])],
                     'foodPortions': [{'id': 10, 'portionDescription': '1 cup', 'gramWeight': 248, 'measureUnit': {'id': 9999}}]}
        self.write_source()

    def write_source(self):
        self.path.write_text(json.dumps({'SurveyFoods': [self.food]}))
        self.manifest['sha256'] = {self.path.name: hashlib.sha256(self.path.read_bytes()).hexdigest()}

    def run_import(self, existing=None):
        return module.import_fndds(self.path, self.mapping, self.manifest, existing or [])

    def test_identity_nutrients_portions_and_determinism(self):
        catalog, excluded = self.run_import()
        self.assertEqual(excluded, [])
        self.assertEqual(catalog[0]['per100g'], {'kcal': 40, 'protein': 1.67, 'carbs': 5.63, 'fat': 1.13})
        self.assertEqual(catalog[0]['portions'], [{'label': '1 taza', 'grams': 248}])
        self.assertEqual(catalog[0]['provenance']['dataset'], 'FNDDS')
        self.assertFalse(catalog[0]['planningEligible'])
        self.food['foodNutrients'].reverse()
        self.write_source()
        self.assertEqual(module.render(catalog), module.render(self.run_import()[0]))

    def test_rejects_source_tampering(self):
        self.path.write_text(self.path.read_text() + '\n')
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            self.run_import()

    def test_rejects_malformed_or_duplicate_synonyms(self):
        for aliases in [[], [''], ['  '], [None], ['pan con de queso'], ['sopa de de pollo'],
                        ['burrito de frijols'], ['pan con queso queso'], ['sopa sopa de pollo'],
                        ['café con leche'], ['Coffee, cafe con leche'],
                        ['café preparado con leche', ' CAFÉ preparado con leche '],
                        ['café preparado con leche', 'cafe preparado con leche']]:
            with self.subTest(aliases=aliases):
                self.mapping[0]['synonyms'] = aliases
                with self.assertRaisesRegex(ValueError, 'synonym'):
                    self.run_import()

    def test_spanish_synonym_generator_preserves_phrases_and_agreement(self):
        from fndds_synonyms import synonyms_for
        examples = {
            'Sándwich de queso': 'pan con queso',
            'Sándwich de jamón en pan blanco': 'pan con jamón en pan blanco',
            'Sándwich de albóndigas': 'pan con albóndigas',
            'Burrito de cerdo, porotos, arroz y queso': 'burrito de cerdo, frijoles, arroz y queso',
            'Panqueques simples': 'tortitas simples',
            'Fideos integrales con queso': 'pasta integral con queso',
            'Helado de vainilla': 'helado sabor vainilla',
            'Sopa de wantán': 'sopa wantan',
            'Hamburguesa en pan': 'burger en pan',
            'Sándwich de helado de vainilla': 'galletas rellenas de helado de vainilla',
        }
        for name, alias in examples.items():
            with self.subTest(name=name):
                self.assertIn(alias, synonyms_for(name))
        with self.assertRaisesRegex(ValueError, 'synonyms required'):
            synonyms_for('Plato sin alternativa revisada')

    def test_all_curated_synonyms_are_valid_and_reproducible(self):
        from fndds_synonyms import synonyms_for, validate_synonyms
        for row in json.loads((module.DATA / 'fndds-mapping.json').read_text()):
            with self.subTest(food=row['id']):
                validate_synonyms(row['name'], row['sourceName'], row['synonyms'])
                self.assertEqual(row['synonyms'], synonyms_for(row['name']))

    def test_rejects_changed_identity_dataset_or_version(self):
        for key, value in [('description', 'Other food'), ('dataType', 'SR Legacy'), ('endDate', '12/31/2020')]:
            previous = self.food[key]
            self.food[key] = value
            self.write_source()
            with self.assertRaises(ValueError):
                self.run_import()
            self.food[key] = previous

    def test_rejects_duplicates_across_sources(self):
        for row in [{'id': 'fndds-fixture', 'name': 'Otro', 'provenance': {}},
                    {'id': 'other', 'name': 'Otro', 'provenance': {'fdcId': 1}},
                    {'id': 'other', 'name': 'Café con leche', 'provenance': {}}]:
            with self.assertRaisesRegex(ValueError, 'duplicate'):
                self.run_import([row])

    def test_units_and_missing_values_are_not_guessed(self):
        self.food['foodNutrients'][0]['nutrient']['unitName'] = 'kJ'
        self.write_source()
        with self.assertRaisesRegex(ValueError, 'unit'):
            self.run_import()
        self.food['foodNutrients'].pop(0)
        self.write_source()
        catalog, excluded = self.run_import()
        self.assertEqual(catalog, [])
        self.assertEqual(excluded[0]['missing'], ['kcal'])

    def test_portion_identity_grams_and_conversion(self):
        for key, value in [('portionDescription', '1 bottle'), ('gramWeight', 0), ('gramWeight', float('nan'))]:
            previous = self.food['foodPortions'][0][key]
            self.food['foodPortions'][0][key] = value
            self.write_source()
            with self.assertRaisesRegex(ValueError, 'portion'):
                self.run_import()
            self.food['foodPortions'][0][key] = previous
        self.food['foodPortions'][0].update(portionDescription='1 fl oz (no ice)', gramWeight=31)
        self.mapping[0]['portionMapping'][0].update(sourceDescription='1 fl oz (no ice)', multiplier=8)
        self.write_source()
        self.assertEqual(self.run_import()[0][0]['portions'], [{'label': '1 taza', 'grams': 248}])
        self.mapping[0]['portionMapping'][0]['multiplier'] = 10
        with self.assertRaisesRegex(ValueError, 'conversion'):
            self.run_import()


class RecipeTests(unittest.TestCase):
    def setUp(self):
        self.document = {'source': 'StrongerFit', 'dataset': 'Recetas chilenas', 'version': '1',
                         'license': 'CC0-1.0', 'importedAt': '2026-12-12', 'recipes': [{
                             'id': 'recipe', 'name': 'Prueba', 'synonyms': ['prueba casera'], 'role': 'carb',
                             'category': 'mixed', 'meals': ['lunch'], 'comment': 'Fixture, not a real recipe',
                             'ingredients': [{'foodId': 'base', 'grams': 200}, {'foodId': 'water', 'grams': 100}],
                             'yield': {'cookedGrams': 250, 'servings': 2}, 'portion': {'label': '1 plato', 'grams': 125}}]}
        self.existing = [
            {'id': 'base', 'name': 'Base', 'tags': ['gluten'], 'per100g': {'kcal': 400, 'protein': 10, 'carbs': 90, 'fat': 0}},
            {'id': 'water', 'name': 'Agua', 'tags': [], 'per100g': {'kcal': 0, 'protein': 0, 'carbs': 0, 'fat': 0}},
        ]

    def run_import(self):
        return module.import_recipes(self.document, self.existing)

    def test_sum_and_cooked_yield_are_the_only_nutrient_inputs(self):
        food = self.run_import()[0]
        self.assertEqual(food['per100g'], {'kcal': 320, 'protein': 8, 'carbs': 72, 'fat': 0})
        self.assertEqual(food['tags'], ['gluten'])
        self.assertFalse(food['verified'])
        self.assertFalse(food['planningEligible'])
        self.assertTrue(food['provenance']['estimated'])
        self.document['recipes'][0]['yield']['cookedGrams'] = 300
        self.document['recipes'][0]['portion']['grams'] = 150
        self.assertAlmostEqual(self.run_import()[0]['per100g']['kcal'], 800 / 3, places=5)

    def test_unknown_ingredient_and_invalid_grams_fail_closed(self):
        for value in [0, -1, float('nan'), float('inf'), True]:
            self.document['recipes'][0]['ingredients'][0]['grams'] = value
            with self.assertRaisesRegex(ValueError, 'ingredient'):
                self.run_import()
        self.document['recipes'][0]['ingredients'][0].update(foodId='missing', grams=200)
        with self.assertRaisesRegex(ValueError, 'ingredient'):
            self.run_import()

    def test_yield_portion_and_water_mass_are_validated(self):
        row = self.document['recipes'][0]
        for obj, key in [(row['yield'], 'cookedGrams'), (row['yield'], 'servings'), (row['portion'], 'grams')]:
            previous = obj[key]
            for value in [0, -1, float('nan'), float('inf'), True]:
                obj[key] = value
                with self.assertRaisesRegex(ValueError, 'yield or portion'):
                    self.run_import()
            obj[key] = previous
        row['yield']['cookedGrams'] = 350
        row['portion']['grams'] = 175
        with self.assertRaisesRegex(ValueError, 'declare water'):
            self.run_import()

    def test_duplicate_identity_and_ingredients_rejected(self):
        self.document['recipes'].append(copy.deepcopy(self.document['recipes'][0]))
        with self.assertRaisesRegex(ValueError, 'duplicate recipe'):
            self.run_import()
        self.document['recipes'].pop()
        self.document['recipes'][0]['ingredients'].append({'foodId': 'base', 'grams': 10})
        with self.assertRaisesRegex(ValueError, 'duplicate ingredients'):
            self.run_import()

    def test_implausible_computation_rejected(self):
        self.existing[0]['per100g']['kcal'] = 900
        with self.assertRaisesRegex(ValueError, 'implausible'):
            self.run_import()

    def test_manual_nutrients_and_recipe_dependencies_rejected(self):
        self.document['recipes'][0]['per100g'] = {'kcal': 1}
        with self.assertRaisesRegex(ValueError, 'must be computed'):
            self.run_import()
        del self.document['recipes'][0]['per100g']
        self.existing[0]['provenance'] = {'estimated': True}
        with self.assertRaisesRegex(ValueError, 'ingredient'):
            self.run_import()

    def test_recipe_order_does_not_change_rendered_bytes(self):
        second = copy.deepcopy(self.document['recipes'][0])
        second.update(id='another', name='Otra')
        self.document['recipes'].append(second)
        first = module.render(self.run_import()).encode()
        self.document['recipes'].reverse()
        self.existing.reverse()
        self.assertEqual(first, module.render(self.run_import()).encode())


if __name__ == '__main__':
    unittest.main()
