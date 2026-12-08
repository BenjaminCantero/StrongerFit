import { describe, expect, it } from 'vitest';
import { catalog, distributeSessionEnergy, estimatedSeconds, netKcal } from './index';

describe('energy estimate', () => {
  it('uses net MET energy and rounds to five kcal', () => {
    // Gross is 257.25 kcal; net is 2.5 / 3.5 of that, rounded to 185.
    expect(netKcal(3.5, 70, 60)).toBe(185);
  });
  it('covers every catalog exercise with a MET', () => expect(catalog.every((exercise) => exercise.met > 1)).toBe(true));
  it('uses duration for cardio and excludes the final planned rest', () => {
    expect(estimatedSeconds({ exerciseId: 'x', met: 3.5, restSeconds: 60, sets: [{ reps: 10 }, { reps: 10 }] })).toBe(120);
    expect(distributeSessionEnergy([{ exerciseId: 'x', met: 3.5, restSeconds: 0, sets: [{ durationSeconds: 600 }] }], 70, 600)[0]!.kcal).toBe(30);
  });
});
