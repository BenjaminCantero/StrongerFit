import type { MealId } from './food-entry';

// Comida sugerida según la hora local: la persona puede cambiarla en la hoja de agregar.
export function mealForHour(hour: number): MealId {
  if (hour >= 20) return 'dinner';
  if (hour >= 16) return 'snack';
  if (hour >= 11) return 'lunch';
  return 'breakfast';
}
