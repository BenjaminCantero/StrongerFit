import type { SessionExercise } from './session';

export type MovementSummary =
  | { kind: 'load'; completedSets: number; maxWeightKg: number; maxWeightReps: number }
  | { kind: 'reps'; completedSets: number; bestReps: number }
  | { kind: 'duration'; completedSets: number; totalDurationSeconds: number };

// El resumen de cada movimiento comunica su mejor resultado sin confundir
// carga, repeticiones y duración.
export function movementSummary(exercise: SessionExercise): MovementSummary | null {
  const completedSets = exercise.sets.filter((set) => set.completed);
  if (!completedSets.length) return null;

  if (exercise.measure === 'duration') {
    return {
      kind: 'duration',
      completedSets: completedSets.length,
      totalDurationSeconds: completedSets.reduce((total, set) => total + set.reps, 0),
    };
  }

  if (exercise.measure === 'bodyweight-reps') {
    return {
      kind: 'reps',
      completedSets: completedSets.length,
      bestReps: Math.max(...completedSets.map((set) => set.reps)),
    };
  }

  const topSet = completedSets.reduce((top, set) => set.weightKg > top.weightKg ? set : top);
  return {
    kind: 'load',
    completedSets: completedSets.length,
    maxWeightKg: topSet.weightKg,
    maxWeightReps: topSet.reps,
  };
}
