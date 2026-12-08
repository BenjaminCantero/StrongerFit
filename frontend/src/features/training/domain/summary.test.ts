import { describe, expect, it } from 'vitest';
import { movementSummary } from './summary';
import type { SessionExercise } from './session';

const exercise: SessionExercise = {
  id: 'press-inclinado', exerciseId: 'press-inclinado', name: 'Press inclinado con mancuernas', muscleGroup: 'Pecho',
  restSeconds: 90, technique: [], history: [],
  sets: [
    { id: 1, weightKg: 5, reps: 10, completed: true },
    { id: 2, weightKg: 5, reps: 10, completed: true },
    { id: 3, weightKg: 5, reps: 10, completed: true },
  ],
};

describe('resumen de movimientos', () => {
  it('muestra la carga máxima y no el volumen bajo la etiqueta de máximo', () => {
    expect(movementSummary(exercise)).toEqual({ completedSets: 3, maxWeightKg: 5, maxWeightReps: 10 });
  });

  it('elige la serie completada de mayor carga', () => {
    expect(movementSummary({ ...exercise, sets: [...exercise.sets, { id: 4, weightKg: 7.5, reps: 6, completed: true }] }))
      .toMatchObject({ maxWeightKg: 7.5, maxWeightReps: 6 });
  });
});
