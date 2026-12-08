import { nutrientsForGrams, sumNutrients, type Food, type FoodEntry, type MealId } from './food-entry';

export type SavedFoodItem = { foodId: string; grams: number };
export type SavedFood = { id: string; name: string; items: SavedFoodItem[] };

export function defaultFoodName(names: readonly string[]): string {
  if (!names.length) return 'Mi comida';
  if (names.length === 1) return names[0]!;
  return `${names[0]} con ${names.slice(1).map((name) => name.toLocaleLowerCase('es')).join(' y ')}`;
}

// An unavailable catalog food invalidates the whole meal: never silently log a partial recipe.
export function savedFoodEntry(saved: Pick<SavedFood, 'name' | 'items'>, foods: readonly Food[], meal: MealId): FoodEntry | null {
  if (!saved.items.length || saved.items.length > 50) return null;
  const catalog = new Map(foods.map((food) => [food.id, food]));
  const items: FoodEntry['items'] = [];
  for (const item of saved.items) {
    const food = catalog.get(item.foodId);
    if (!food || !Number.isFinite(item.grams) || item.grams < 1 || item.grams > 2000) return null;
    items.push({ foodId: food.id, name: food.name, grams: item.grams, unit: 'g', nutrients: nutrientsForGrams(food, item.grams) });
  }
  return { id: 0, name: (saved.name.trim() || defaultFoodName(items.map((item) => item.name))).slice(0, 120), meal, items, nutrients: sumNutrients(items.map((item) => item.nutrients)) };
}
