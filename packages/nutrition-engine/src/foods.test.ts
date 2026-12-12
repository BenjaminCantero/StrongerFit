import { describe, expect, it } from 'vitest';
import { foodCatalog } from './foods';
import { generateMealPlan, swapOptions } from './meal-plan';
import original from '../data/usda-release.json';
import local from '../data/unverified-foods.json';
import fndds from '../data/fndds-mapping.json';
import fnddsRelease from '../data/fndds-release.json';
import recipes from '../data/chilean-recipes.json';

const targets = { kcal: 2100, protein: 130, carbs: 230, fat: 65 };

describe('catálogo USDA', () => {
  it('conserva los 53 IDs, sin duplicados y con cobertura equilibrada', () => {
    const ids = foodCatalog.map((food) => food.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(original.originalIds).toHaveLength(53);
    expect(ids).toEqual(expect.arrayContaining(original.originalIds));
    // SR base is preserved; the focused FNDDS extension adds 300–500 diary foods.
    expect(foodCatalog.filter((food) => food.verified === true).length).toBeGreaterThanOrEqual(300);
    expect(fndds.length).toBeGreaterThanOrEqual(300);
    expect(fndds.length).toBeLessThanOrEqual(500);
    expect(ids).toHaveLength(496 + fndds.length + 13 + recipes.recipes.length);
    for (const role of ['protein', 'dairy', 'carb', 'veg', 'fruit', 'fat']) {
      expect(foodCatalog.filter((food) => food.role === role).length).toBeGreaterThanOrEqual(30);
    }
    for (const food of foodCatalog) expect(ids).toEqual(expect.arrayContaining(food.pairingIds));
  });

  it('cada ítem USDA conserva su fecha de importación y los originales no cambian', () => {
    // Lote original (manifiesto), ampliación CO-01 y alimentos comunes en Chile. Una fecha nueva exige actualizar esta lista a propósito.
    const allowed = new Set([original.importedAt, '2026-11-26', '2026-12-04', fnddsRelease.importedAt, '2026-12-12']);
    expect(original.importedAt).toBe('2026-11-09');
    for (const food of foodCatalog) {
      if (!food.verified) continue;
      expect(allowed.has(food.provenance.importedAt)).toBe(true);
      if (original.originalIds.includes(food.id)) expect(food.provenance.importedAt).toBe(original.importedAt);
    }
    expect(foodCatalog.filter((food) => food.verified && food.provenance.importedAt === '2026-11-26').length).toBeGreaterThanOrEqual(70);
    expect(foodCatalog.filter((food) => food.verified && food.provenance.importedAt === '2026-12-04').length).toBeGreaterThanOrEqual(140);
  });

  it('conserva nombres españoles revisados, sinónimos, identidad y porciones FNDDS', () => {
    const imported = foodCatalog.filter((food) => food.provenance.dataset === 'FNDDS');
    expect(imported).toHaveLength(fndds.length);
    expect(new Set(foodCatalog.map((food) => food.name.toLowerCase())).size).toBe(foodCatalog.length);
    for (const row of fndds) {
      const food = imported.find((food) => food.id === row.id)!;
      expect(food.name).toBe(row.name);
      expect(food.name).not.toMatch(/\b(with|without|sandwich|cheese|chicken|beef|coffee|juice|soup)\b/i);
      expect(food.sourceName).toBe(row.sourceName);
      expect(food.synonyms).toEqual(row.synonyms);
      expect(food.synonyms?.length).toBeGreaterThan(0);
      expect(food.portions.length).toBeGreaterThan(0);
      expect(food.portions.some((p) => p.grams === food.defaultGrams)).toBe(true);
      expect(food.provenance).toEqual({ source: 'USDA FoodData Central', dataset: 'FNDDS', fdcId: row.fdcId,
        version: '2021-2023', license: 'CC0-1.0', importedAt: '2026-12-08' });
      expect(food.category).toBe(row.category);
      expect(food.planningEligible).toBe(false);
    }
  });

  it('la ampliación del diario conserva la selección de minutas e intercambios', () => {
    const input = { targets, exclusions: [], dietFocus: '' };
    const base = foodCatalog.filter((food) => food.provenance.dataset !== 'FNDDS' && food.provenance.importedAt !== '2026-12-12');
    const before = generateMealPlan({ ...input, foods: base });
    const after = generateMealPlan(input);
    expect(after).toEqual(before);
    if (!before.ok || !after.ok) throw new Error('expected complete meal plans');
    expect(swapOptions(after.plan, 0, 'lunch', 0)).toEqual(swapOptions(before.plan, 0, 'lunch', 0, base));
  });

  it('exige procedencia completa y mantiene los valores propios no verificados', () => {
    for (const food of foodCatalog) {
      expect(food.name.trim(), food.id).toBeTruthy();
      expect(food.name, food.id).not.toMatch(/\b(with|without|cheese|chicken|beef|coffee|juice|soup|cooked|raw)\b/i);
      const source = food.provenance;
      expect(source.source).toBeTruthy();
      expect(source.dataset).toBeTruthy();
      expect(source.version).toBeTruthy();
      expect(source.license).toBeTruthy();
      expect(source.importedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (food.verified) {
        expect(food.sourceName?.trim(), food.id).toBeTruthy();
        expect(source.source).toBe('USDA FoodData Central');
        if (source.source !== 'USDA FoodData Central') throw new Error('missing USDA source');
        expect(source.fdcId).toBeGreaterThan(0);
        expect(source.license).toBe('CC0-1.0');
      } else if (!source.estimated) {
        expect(source.source).toBe('StrongerFit');
        expect(food).toEqual(local.find((entry) => entry.id === food.id));
      }
    }
  });

  it('mantiene rangos plausibles y coherencia energética 4/4/9', () => {
    for (const food of foodCatalog) {
      const n = food.per100g;
      for (const value of Object.values(n)) expect(Number.isFinite(value) && value >= 0, food.id).toBe(true);
      expect(n.kcal, food.id).toBeLessThanOrEqual(950);
      for (const macro of [n.protein, n.carbs, n.fat]) expect(macro, food.id).toBeLessThanOrEqual(100);
      expect(n.protein + n.carbs + n.fat, food.id).toBeLessThanOrEqual(101);
      // USDA uses specific Atwater factors and carbohydrate by difference includes fiber.
      // Absolute allowance handles low-energy vegetables; relative allowance handles seeds/nuts.
      // Cinnamon and dry yeast have 53.1 and 26.9 g fiber/100 g respectively
      // (pinned official SR CSV, nutrient 1079).
      // Carbohydrate by difference includes it: use 2 kcal/g for that fiber.
      const fiberCorrection = ({ 'usda-171320': 53.1, 'usda-175043': 26.9 }[food.id] ?? 0) * 2;
      expect(Math.abs(n.kcal - (n.protein * 4 + n.carbs * 4 + n.fat * 9 - fiberCorrection)), food.id)
        .toBeLessThanOrEqual(Math.max(20, n.kcal * 0.2));
    }
    expect(foodCatalog.find((food) => food.id === 'chicken')?.per100g)
      .toEqual({ kcal: 151, protein: 30.54, carbs: 0, fat: 3.17 });
  });

  it('las medidas caseras son pocas, únicas, ordenadas por gramos y en español', () => {
    const labels = new Set<string>();
    for (const food of foodCatalog) {
      expect(food.portions.length, food.id).toBeLessThanOrEqual(4);
      expect(new Set(food.portions.map((portion) => portion.label)).size, food.id).toBe(food.portions.length);
      expect(food.portions.map((portion) => portion.grams), food.id).toEqual(food.portions.map((portion) => portion.grams).sort((a, b) => a - b));
      for (const portion of food.portions) {
        expect(portion.grams, food.id).toBeGreaterThan(0);
        expect(portion.grams, food.id).toBeLessThanOrEqual(2000);
        expect(portion.label, food.id).toMatch(/^1 [a-záéíóúñ ]+$/);
        labels.add(portion.label);
      }
      if (!food.verified && !food.provenance.estimated) expect(food.portions).toEqual([]);
    }
    expect(foodCatalog.filter((food) => food.portions.length > 0).length).toBeGreaterThanOrEqual(200);
    expect(foodCatalog.find((food) => food.id === 'eggs')?.portions).toContainEqual({ label: '1 unidad grande', grams: 50 });
    expect([...labels].every((label) => !/\b(oz|lb|cup|tbsp|tsp|slice)\b/.test(label))).toBe(true);
  });

  it('mantiene etiquetas animales y lácteas coherentes, incluso sin lactosa', () => {
    for (const food of foodCatalog) {
      if (food.tags.includes('lactosa')) expect(food.tags).toContain('lacteo');
      if (food.tags.some((tag) => ['lacteo', 'huevo', 'carne', 'pescado', 'mariscos'].includes(tag))) expect(food.tags).toContain('animal');
    }
    expect(foodCatalog.find((food) => food.id === 'lactose-free-milk')?.tags).toEqual(['lacteo', 'animal']);
  });

  it('excluye no verificados de todas las minutas e intercambios, incluso con catálogo inyectado', () => {
    for (const dietFocus of ['', 'vegana', 'vegetariana']) {
      const result = generateMealPlan({ targets, exclusions: [], dietFocus });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error('no plan');
      for (const day of result.plan.days) for (const meal of day.meals) for (const [index, item] of meal.items.entries()) {
        expect(foodCatalog.find((food) => food.id === item.foodId)?.verified).toBe(true);
        for (const option of swapOptions(result.plan, day.index, meal.meal, index)) {
          expect(foodCatalog.find((food) => food.id === option.item.foodId)?.verified).toBe(true);
        }
      }
    }
    const foods = foodCatalog.map((food) => ({ ...food, verified: false }));
    expect(generateMealPlan({ targets, exclusions: [], dietFocus: '', foods }).ok).toBe(false);
    const valid = generateMealPlan({ targets, exclusions: [], dietFocus: '' });
    if (!valid.ok) throw new Error('no plan');
    expect(swapOptions(valid.plan, 0, 'lunch', 0, foods)).toEqual([]);
  });
});
