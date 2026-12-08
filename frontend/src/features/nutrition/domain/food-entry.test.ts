import { describe, expect, it } from 'vitest';
import { foodsCatalog } from '../data/foods.catalog';
import { canConfirm, createFoodEntry, draftTotals, foodEntryReducer, initialFoodChoices, nutrientsForGrams, parseGrams, searchFoods,
  type FoodEntryState } from './food-entry';

const initial = () => createFoodEntry(foodsCatalog);

describe('cantidad y nutrientes', () => {
  it('escala la base por 100 g y conserva precisión antes del redondeo de presentación', () => {
    const nutrients = nutrientsForGrams(foodsCatalog[0]!, 150);
    expect(nutrients.kcal).toBe(226.5);
    expect(nutrients.protein).toBe(45.81);
    expect(nutrients.carbs).toBe(0);
    expect(nutrients.fat).toBeCloseTo(4.755);
  });

  it('convierte 150 g en 1,25 porciones de 120 g y calcula una porción completa', () => {
    let state = foodEntryReducer(initial(), { type: 'set-mode', mode: 'portions' });
    expect(state.draft.quantity).toBe('1,25');
    expect(state.draft.grams).toBe(150);
    state = foodEntryReducer(state, { type: 'set-quantity', value: '1' });
    expect(state.draft.grams).toBe(120);
    expect(draftTotals(state).kcal).toBe(181.2);
  });

  it('conserva gramos exactos tras alternar unidades con una fracción periódica', () => {
    let state = foodEntryReducer(initial(), { type: 'set-quantity', value: '155' });
    for (let index = 0; index < 10; index++) {
      state = foodEntryReducer(state, { type: 'set-mode', mode: 'portions' });
      state = foodEntryReducer(state, { type: 'set-mode', mode: 'grams' });
    }
    expect(state.draft.grams).toBe(155);
    expect(state.draft.quantity).toBe('155');
  });

  it('los ajustes rápidos siguen expresados en gramos aunque se muestren porciones', () => {
    let state = foodEntryReducer(initial(), { type: 'set-mode', mode: 'portions' });
    state = foodEntryReducer(state, { type: 'adjust-grams', delta: 10 });
    expect(state.draft.grams).toBe(160);
    state = foodEntryReducer(state, { type: 'adjust-grams', delta: -1000 });
    expect(state.draft.grams).toBe(0);
    expect(canConfirm(state)).toBe(false);
    expect(foodEntryReducer(state, { type: 'reset-quantity' }).draft.grams).toBe(150);
  });

  it('una medida casera fija los gramos exactos, respeta el modo y la cantidad sigue editable', () => {
    let state = foodEntryReducer(initial(), { type: 'set-grams', grams: 240 });
    expect(state.draft).toMatchObject({ grams: 240, quantity: '240', mode: 'grams' });
    state = foodEntryReducer(state, { type: 'key', key: '5' });
    expect(state.draft.grams).toBe(2405);
    state = foodEntryReducer(foodEntryReducer(initial(), { type: 'set-mode', mode: 'portions' }), { type: 'set-grams', grams: 75 });
    expect(state.draft).toMatchObject({ grams: 75, quantity: '0,625' });
    expect(foodEntryReducer(state, { type: 'adjust-grams', delta: 10 }).draft.grams).toBe(85);
    for (const grams of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) expect(foodEntryReducer(initial(), { type: 'set-grams', grams })).toEqual(initial());
  });

  it('el catálogo del formulario expone las medidas caseras de los alimentos con USDA food_portion', () => {
    const apple = foodsCatalog.find((food) => food.id === 'apple');
    expect(apple?.portions?.some((portion) => portion.label === '1 unidad mediana')).toBe(true);
  });

  it('acepta decimales locales y rechaza entradas vacías, negativas o no finitas', () => {
    expect(parseGrams('1,5', 'portions', 120)).toBe(180);
    expect(parseGrams('1.5', 'portions', 120)).toBe(180);
    const portions = foodEntryReducer(initial(), { type: 'set-mode', mode: 'portions' });
    expect(foodEntryReducer(portions, { type: 'set-quantity', value: '1,5' }).draft).toMatchObject({ quantity: '1,5', grams: 180 });
    for (const value of ['', '-1', 'NaN', 'Infinity', '2e3', '1,2,3', '1,1234567']) {
      const state = foodEntryReducer(initial(), { type: 'set-quantity', value });
      expect(state.draft.grams).toBeNull();
      expect(canConfirm(state)).toBe(false);
      expect(foodEntryReducer(state, { type: 'confirm' }).entries).toHaveLength(0);
    }
  });

  it('edita con teclado, decimal y retroceso sin admitir separadores duplicados', () => {
    let state = foodEntryReducer(initial(), { type: 'set-mode', mode: 'portions' });
    state = foodEntryReducer(state, { type: 'key', key: 'clear' });
    for (const key of ['1', ',', '2', '5']) state = foodEntryReducer(state, { type: 'key', key });
    expect(state.draft.grams).toBe(150);
    expect(foodEntryReducer(state, { type: 'key', key: ',' })).toBe(state);
    state = foodEntryReducer(state, { type: 'key', key: 'backspace' });
    expect(state.draft.quantity).toBe('1,2');
    expect(state.draft.grams).toBe(144);
  });
});

describe('selección y confirmación', () => {
  it('suma y quita acompañamientos sin duplicarlos ni cambiar la cantidad principal', () => {
    let state = foodEntryReducer(initial(), { type: 'toggle-side', foodId: 'avocado' });
    state = foodEntryReducer(state, { type: 'toggle-side', foodId: 'bread' });
    expect(draftTotals(state).kcal).toBe(441.5);
    expect(draftTotals(state).protein).toBe(51.31);
    expect(state.draft.grams).toBe(150);
    state = foodEntryReducer(state, { type: 'toggle-side', foodId: 'avocado' });
    expect(draftTotals(state).kcal).toBe(361.5);
    expect(foodEntryReducer(state, { type: 'toggle-side', foodId: 'chicken' })).toBe(state);
    expect(foodEntryReducer(state, { type: 'toggle-side', foodId: 'unknown' })).toBe(state);
  });

  it('cambiar de alimento reinicia cantidad, unidad y acompañamientos conservando la comida', () => {
    let state = foodEntryReducer(initial(), { type: 'select-meal', meal: 'dinner' });
    state = foodEntryReducer(state, { type: 'toggle-side', foodId: 'avocado' });
    state = foodEntryReducer(state, { type: 'set-mode', mode: 'portions' });
    state = foodEntryReducer(state, { type: 'select-food', foodId: 'bread' });
    expect(state.draft).toEqual({ foodId: 'bread', meal: 'dinner', mode: 'grams', quantity: '50', grams: 50, sideIds: [] });
    expect(foodsCatalog[0]?.defaultGrams).toBe(150);
  });

  it('confirma una sola vez y conserva un snapshot independiente de ediciones posteriores', () => {
    let state = foodEntryReducer(initial(), { type: 'select-meal', meal: 'snack' });
    state = foodEntryReducer(state, { type: 'toggle-side', foodId: 'avocado' });
    state = foodEntryReducer(state, { type: 'confirm' });
    expect(state.entries).toHaveLength(1);
    expect(state.lastEntry).toMatchObject({ id: 1, meal: 'snack', nutrients: { kcal: 306.5 } });
    expect(state.lastEntry?.items).toHaveLength(2);
    expect(foodEntryReducer(state, { type: 'confirm' })).toBe(state);
    expect(foodEntryReducer(state, { type: 'set-quantity', value: '300' })).toBe(state);
    let next: FoodEntryState = foodEntryReducer(state, { type: 'start-new' });
    next = foodEntryReducer(next, { type: 'select-food', foodId: 'bread' });
    next = foodEntryReducer(next, { type: 'confirm' });
    expect(next.entries).toHaveLength(2);
    expect(next.entries[0]).toBe(state.entries[0]);
    expect(next.entries[0]?.nutrients.kcal).toBe(306.5);
    expect(next.lastEntry?.id).toBe(2);
  });

  it('busca sin distinguir acentos, mayúsculas u orden de palabras', () => {
    expect(searchFoods(foodsCatalog, ' PLANCHA pechugá ').map((food) => food.id)).toEqual(['chicken']);
    expect(searchFoods(foodsCatalog, '')).toEqual([]);
    expect(searchFoods(foodsCatalog, 'alimento inexistente')).toEqual([]);
  });
});


describe('registro por hora y presentación', () => {
  it('elige la comida usando la hora local y respeta los límites', async () => {
    const { mealForTime } = await import('./food-entry');
    for (const [hour, minute, meal] of [[0, 0, 'breakfast'], [10, 59, 'breakfast'], [11, 0, 'lunch'], [15, 59, 'lunch'], [16, 0, 'snack'], [19, 29, 'snack'], [19, 30, 'dinner']] as const) {
      expect(mealForTime(new Date(2026, 0, 1, hour, minute))).toBe(meal);
    }
  });
  it('pluraliza los resultados', async () => {
    const { resultCountLabel } = await import('./food-entry');
    expect([0, 1, 2].map(resultCountLabel)).toEqual(['0 resultados', '1 resultado', '2 resultados']);
  });
  it('actualiza energía al cambiar la porción y conserva la comida al seleccionar', () => {
    let state = initial();
    state = foodEntryReducer(state, { type: 'select-meal', meal: 'snack' });
    state = foodEntryReducer(state, { type: 'select-food', foodId: foodsCatalog[0]!.id });
    state = foodEntryReducer(state, { type: 'set-quantity', value: '50' });
    expect(state.draft.meal).toBe('snack');
    expect(draftTotals(state).kcal).toBeCloseTo(foodsCatalog[0]!.per100g.kcal / 2);
    state = foodEntryReducer(state, { type: 'set-quantity', value: '0' });
    expect(canConfirm(state)).toBe(false);
  });
});


describe('alimentos iniciales', () => {
  it('muestra alimentos únicos del catálogo, ordenados por fecha y registro más reciente', () => {
    const item = (foodId: string) => ({ foodId, name: '', grams: 100, nutrients: { kcal: 0, protein: 0, carbs: 0, fat: 0 } });
    const entries = [
      { date: '2026-12-01', items: [item('chicken'), item('bread')] },
      { date: '2026-12-02', items: [item('avocado'), item('missing')] },
      { date: '2026-12-02', items: [item('bread'), item('chicken')] },
    ];
    const choices = initialFoodChoices(foodsCatalog, entries);
    expect(choices.label).toBe('Recientes');
    expect(choices.foods.map((food) => food.id)).toEqual(['bread', 'chicken', 'avocado']);
  });

  it('sugiere hasta ocho alimentos si no hay registros del catálogo', () => {
    expect(initialFoodChoices(foodsCatalog, [])).toEqual({ label: 'Sugeridos', foods: foodsCatalog.slice(0, 8) });
  });
});

describe('exploración y agregado rápido', () => {
  it('filtra por el grupo del catálogo y deja los alimentos sin grupo en otros', async () => {
    const { foodsInCategory } = await import('./food-entry');
    const foods = [{ ...foodsCatalog[0]!, role: 'protein' as const }, { ...foodsCatalog[1]!, role: 'fruit' as const }, { ...foodsCatalog[2]!, role: undefined }];
    expect(foodsInCategory(foods, 'fruit').map((food) => food.id)).toEqual([foods[1]!.id]);
    expect(foodsInCategory(foods, 'other').map((food) => food.id)).toEqual([foods[2]!.id]);
  });
  it('ordena por frecuencia, incluye acompañamientos y omite alimentos ajenos al catálogo', async () => {
    const { frequentFoods } = await import('./food-entry');
    const item = (foodId: string) => ({ foodId, name: '', grams: 1, nutrients: { kcal: 0, protein: 0, carbs: 0, fat: 0 } });
    expect(frequentFoods(foodsCatalog, [{ items: [item('chicken'), item('bread')] }, { items: [item('bread'), item('missing')] }]).map((food) => food.id)).toEqual(['bread']);
  });
  it('no ofrece frecuentes con un solo registro ni cuando todos ya aparecen en recientes', async () => {
    const { frequentFoods } = await import('./food-entry');
    const item = { foodId: 'bread', name: '', grams: 100, nutrients: { kcal: 0, protein: 0, carbs: 0, fat: 0 } };
    const entry = { date: '2026-12-02', items: [item] };
    expect(frequentFoods(foodsCatalog, [entry])).toEqual([]);
    const entries = [entry, entry];
    const recentIds = initialFoodChoices(foodsCatalog, entries).foods.map((food) => food.id);
    expect(frequentFoods(foodsCatalog, entries, 8, recentIds)).toEqual([]);
  });
  it('conserva frecuentes repetidos fuera de los ocho recientes y excluye antes de limitar', async () => {
    const { frequentFoods } = await import('./food-entry');
    const foods = Array.from({ length: 11 }, (_, index) => ({ ...foodsCatalog[0]!, id: `food-${index}`, name: `Alimento ${index}` }));
    const entry = (food: typeof foods[number], date: string) => ({ date, items: [{ foodId: food.id, name: food.name, grams: 100, nutrients: food.per100g }] });
    const entries = [
      ...foods.slice(0, 2).flatMap((food) => [entry(food, '2026-12-01'), entry(food, '2026-12-01')]),
      ...foods.slice(2).map((food) => entry(food, '2026-12-02')),
      entry(foods[10]!, '2026-12-02'),
    ];
    const recentIds = initialFoodChoices(foods, entries).foods.map((food) => food.id);
    expect(recentIds).toHaveLength(8);
    expect(frequentFoods(foods, entries, 1, recentIds).map((food) => food.id)).toEqual(['food-0']);
    expect(frequentFoods(foods, entries, 8, recentIds).map((food) => food.id)).toEqual(['food-0', 'food-1']);
  });
  it('crea la entrada de la comida elegida con la porción predeterminada y sus nutrientes', async () => {
    const { quickFoodEntry } = await import('./food-entry');
    const food = foodsCatalog[0]!;
    expect(quickFoodEntry(food, 'dinner')).toMatchObject({ meal: 'dinner', items: [{ foodId: food.id, grams: food.defaultGrams, unit: 'g' }], nutrients: { kcal: food.per100g.kcal * food.defaultGrams / 100 } });
  });
});
