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
    expect(movementSummary(exercise)).toEqual({ kind: 'load', completedSets: 3, maxWeightKg: 5, maxWeightReps: 10 });
  });

  it('elige la serie completada de mayor carga', () => {
    expect(movementSummary({ ...exercise, sets: [...exercise.sets, { id: 4, weightKg: 7.5, reps: 6, completed: true }] }))
      .toMatchObject({ kind: 'load', maxWeightKg: 7.5, maxWeightReps: 6 });
  });

  it('suma la duración de las series completadas de cardio', () => {
    expect(movementSummary({ ...exercise, name: 'Trote suave', measure: 'duration', sets: [
      { id: 1, weightKg: 0, reps: 900, completed: true },
      { id: 2, weightKg: 0, reps: 900, completed: true },
    ] })).toEqual({ kind: 'duration', completedSets: 2, totalDurationSeconds: 1800 });
  });

  it('suma la duración de las series isométricas', () => {
    expect(movementSummary({ ...exercise, name: 'Plancha', measure: 'duration', sets: [
      { id: 1, weightKg: 0, reps: 20, completed: true },
      { id: 2, weightKg: 0, reps: 25, completed: true },
    ] })).toEqual({ kind: 'duration', completedSets: 2, totalDurationSeconds: 45 });
  });

  it('muestra las mejores repeticiones de un ejercicio de peso corporal', () => {
    expect(movementSummary({ ...exercise, name: 'Flexiones', measure: 'bodyweight-reps', sets: [
      { id: 1, weightKg: 0, reps: 12, completed: true },
      { id: 2, weightKg: 0, reps: 15, completed: true },
    ] })).toEqual({ kind: 'reps', completedSets: 2, bestReps: 15 });
  });
});
