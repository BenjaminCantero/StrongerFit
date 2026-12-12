import { describe, expect, it } from 'vitest';
import { mealForHour } from './meal-time';

describe('mealForHour', () => {
  it.each([[6, 'breakfast'], [10, 'breakfast'], [11, 'lunch'], [15, 'lunch'], [16, 'snack'], [19, 'snack'], [20, 'dinner'], [23, 'dinner'], [0, 'breakfast']] as const)(
    'hour %i → %s', (hour, meal) => expect(mealForHour(hour)).toBe(meal));
});
