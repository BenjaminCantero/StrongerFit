import { describe, expect, it } from 'vitest';
import { foodsCatalog } from '../data/foods.catalog';
import { defaultFoodName, savedFoodEntry } from './saved-food';

describe('mis comidas', () => {
  it('construye nombres y suma nutrientes desde el catálogo vigente', () => {
    expect(defaultFoodName(['Pan', 'Queso', 'Cecina'])).toBe('Pan con queso y cecina');
    const [a, b] = foodsCatalog;
    const entry = savedFoodEntry({ name: '', items: [{ foodId: a!.id, grams: 100 }, { foodId: b!.id, grams: 50 }] }, foodsCatalog, 'snack')!;
    expect(entry.items).toHaveLength(2);
    expect(entry.nutrients.kcal).toBeCloseTo(a!.per100g.kcal + b!.per100g.kcal / 2);
    expect(entry.nutrients.protein).toBeCloseTo(a!.per100g.protein + b!.per100g.protein / 2);
    expect(entry.meal).toBe('snack');
  });
  it('no registra recetas incompletas o cantidades inválidas', () => {
    expect(savedFoodEntry({ name: 'X', items: [{ foodId: 'inexistente', grams: 100 }] }, foodsCatalog, 'lunch')).toBeNull();
    expect(savedFoodEntry({ name: 'X', items: [{ foodId: foodsCatalog[0]!.id, grams: 0 }] }, foodsCatalog, 'lunch')).toBeNull();
  });
});
