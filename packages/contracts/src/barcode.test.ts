import { describe, expect, it } from 'vitest';
import { parseProductResponse } from './index';

// Shape from the official ProductNutritionDataV3 and ProductImagesV3 schemas.
const product = {
  code: '3017620422003', product_name: 'Spread', product_name_es: 'Crema',
  nutrition: { aggregated_set: { per: '100g', preparation: 'as_sold', nutrients: {
    'energy-kj': { value: 2252, unit: 'kJ' }, proteins: { value: 6.3, unit: 'g' },
    carbohydrates: { value: 57.5, unit: 'g' }, fat: { value: 30.9, unit: 'g' },
  } } },
  selected_images: { front: { best: { '200': 'https://images.openfoodfacts.org/front.jpg' } } },
};
const parse = (value: unknown) => parseProductResponse({ status: 'success', product: value });

describe('OFF v3.6 product schema', () => {
  it('reads the aggregate, converts kJ and reads the best selected image', () => {
    const result = parse(product);
    expect(result).toMatchObject({ status: 'found', product: { name: 'Crema', imageUrl: product.selected_images.front.best['200'] } });
    if (result.status === 'found') expect(result.product.per100g.kcal).toBeCloseTo(538.24, 1);
  });
  it('accepts normalized computed energy and the original name when Spanish is absent', () => {
    const value = structuredClone(product);
    value.product_name_es = '';
    (value.nutrition.aggregated_set.nutrients as Record<string, unknown>)['energy-kj'] = { value_computed: 2252 };
    expect(parse(value)).toMatchObject({ status: 'found', product: { name: 'Spread' } });
  });
  it('rejects missing macros and blank values instead of inventing zeros', () => {
    for (const nutrients of [{}, { ...product.nutrition.aggregated_set.nutrients, proteins: { value: '' } },
      { ...product.nutrition.aggregated_set.nutrients, fat: { value: -1 } }]) {
      expect(parse({ ...product, nutrition: { aggregated_set: { per: '100g', nutrients } } }).status).toBe('incomplete');
    }
  });
  it('rejects prepared and per-serving data even if legacy flat fields are present', () => {
    for (const aggregate of [{ ...product.nutrition.aggregated_set, preparation: 'prepared' },
      { ...product.nutrition.aggregated_set, per: 'serving' }, {}]) {
      expect(parse({ ...product, nutrition: { aggregated_set: aggregate }, nutriments: {
        'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9,
      } }).status).toBe('incomplete');
    }
  });
  it('falls back to another selected-image language when best/Spanish are absent', () => {
    expect(parse({ ...product, selected_images: { front: { fr: { '200': 'https://images.openfoodfacts.org/fr.jpg' } } } }))
      .toMatchObject({ status: 'found', product: { imageUrl: 'https://images.openfoodfacts.org/fr.jpg' } });
  });
  it('reads the size/language image shape returned by the live staging server', () => {
    expect(parse({ ...product, selected_images: { front: { small: {
      fr: 'https://images.openfoodfacts.net/front_fr.200.jpg',
    } } } })).toMatchObject({ status: 'found', product: { imageUrl: 'https://images.openfoodfacts.net/front_fr.200.jpg' } });
  });
  it('keeps image optional and handles malformed nutrition objects', () => {
    expect(parse({ ...product, selected_images: null })).toMatchObject({ status: 'found', product: { imageUrl: null } });
    expect(parse({ ...product, nutrition: [] }).status).toBe('incomplete');
    expect(parse({ ...product, nutrition: null }).status).toBe('incomplete');
  });
});
