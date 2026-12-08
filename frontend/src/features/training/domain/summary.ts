import type { SessionExercise } from './session';

export type MovementSummary = {
  completedSets: number;
  maxWeightKg: number;
  maxWeightReps: number;
};

// El resumen de cada movimiento comunica la carga máxima, no el volumen.
// Mantener este cálculo separado evita que una etiqueta visual pueda divergir
// del dato que representa.
export function movementSummary(exercise: SessionExercise): MovementSummary | null {
  const completedSets = exercise.sets.filter((set) => set.completed);
  if (!completedSets.length) return null;

  const topSet = completedSets.reduce((top, set) => set.weightKg > top.weightKg ? set : top);
  return {
    completedSets: completedSets.length,
    maxWeightKg: topSet.weightKg,
    maxWeightReps: topSet.reps,
  };
}
