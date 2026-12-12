import { expect, it } from 'vitest';
import { foodCatalog } from './foods';
import source from '../data/chilean-recipes.json';

it('calcula cada receta desde ingredientes existentes, rendimiento y porción positivos', () => {
  expect(source.recipes.length).toBeGreaterThanOrEqual(40);
  expect(source.recipes.length).toBeLessThanOrEqual(60);
  const byId = new Map(foodCatalog.map((food) => [food.id, food]));
  const recipes = foodCatalog.filter((food) => food.provenance.estimated);
  expect(recipes).toHaveLength(source.recipes.length);
  for (const row of source.recipes) {
    const food = byId.get(row.id)!;
    expect(food.verified).toBe(false);
    expect(food.planningEligible).toBe(false);
    expect(food.provenance).toMatchObject({ source: 'StrongerFit', dataset: 'Recetas chilenas',
      estimated: true, version: source.version, license: 'CC0-1.0', ingredients: row.ingredients, yield: row.yield, reason: row.comment });
    expect(row.yield.cookedGrams, row.id).toBeGreaterThan(0);
    expect(row.yield.servings, row.id).toBeGreaterThan(0);
    expect(row.portion.grams, row.id).toBeGreaterThan(0);
    expect(row.portion.grams * row.yield.servings, row.id).toBeCloseTo(row.yield.cookedGrams, 1);
    expect(food.defaultGrams).toBe(row.portion.grams);
    expect(food.portions).toEqual([row.portion]);
    expect(row.comment.length).toBeGreaterThan(30);
    const nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
    const tags = new Set<string>();
    for (const item of row.ingredients) {
      const ingredient = byId.get(item.foodId)!;
      expect(ingredient, `${row.id}: ${item.foodId}`).toBeDefined();
      expect(ingredient.provenance.estimated).not.toBe(true);
      expect(item.grams).toBeGreaterThan(0);
      for (const field of ['kcal', 'protein', 'carbs', 'fat'] as const) {
        nutrients[field] += ingredient.per100g[field] * item.grams / row.yield.cookedGrams;
      }
      ingredient.tags.forEach((tag) => tags.add(tag));
    }
    for (const field of ['kcal', 'protein', 'carbs', 'fat'] as const) expect(food.per100g[field], row.id).toBeCloseTo(nutrients[field], 5);
    expect(food.tags).toEqual([...tags].sort());
    expect(food.per100g.kcal, row.id).toBeGreaterThanOrEqual(5);
    expect(food.per100g.kcal, row.id).toBeLessThanOrEqual(650);
    expect(Math.abs(food.per100g.kcal - (food.per100g.protein * 4 + food.per100g.carbs * 4 + food.per100g.fat * 9)), row.id)
      .toBeLessThanOrEqual(Math.max(20, food.per100g.kcal * .2));
  }
});

it('reutiliza equivalentes existentes sin reemplazar su identidad ni su fuente', () => {
  for (const merge of source.mergedConcepts) {
    const food = foodCatalog.find((food) => food.id === merge.foodId)!;
    expect(food.provenance.source).toBe('USDA FoodData Central');
    expect(food.provenance.estimated).not.toBe(true);
  }
  expect(foodCatalog.filter((food) => food.name === 'Arroz con leche de postre')).toHaveLength(1);
  expect(foodCatalog.filter((food) => food.name.startsWith('Puré de papas'))).toHaveLength(1);
});
