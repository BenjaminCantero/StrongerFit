export const ENERGY_RULE_VERSION = 'energy-met-v1';

export type EnergySet = { reps?: number | null; durationSeconds?: number | null; kind?: 'work' | 'calibration' };
export type EnergyExercise = { exerciseId: string; met: number; sets: EnergySet[]; restSeconds: number; tempo?: [number, number, number] };

/** Net exercise energy (resting MET excluded), rounded to the nearest 5 kcal. */
export function netKcal(met: number, weightKg: number, minutes: number): number {
  const kcal = Math.max(0, met - 1) * 3.5 * weightKg / 200 * Math.max(0, minutes);
  return Math.round(kcal / 5) * 5;
}

// Calibration sets are real work once completed, therefore count them. Uncompleted
// calibration entries never reach a saved session.
export function estimatedSeconds(exercise: EnergyExercise): number {
  const work = exercise.sets.filter((set) => set.kind !== 'calibration' || set.reps || set.durationSeconds);
  if (work.some((set) => set.durationSeconds != null)) return work.reduce((sum, set) => sum + (set.durationSeconds ?? 0), 0);
  const secondsPerRep = exercise.tempo ? exercise.tempo[0] + exercise.tempo[1] + exercise.tempo[2] : 3;
  const active = work.reduce((sum, set) => sum + (set.reps ?? 0) * secondsPerRep, 0);
  return active + Math.max(0, work.length - 1) * exercise.restSeconds;
}

export function distributeSessionEnergy(exercises: EnergyExercise[], weightKg: number, sessionSeconds: number) {
  const weights = exercises.map((exercise) => estimatedSeconds(exercise) * Math.max(0, exercise.met - 1));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  if (!totalWeight || !sessionSeconds) return exercises.map((exercise) => ({ exerciseId: exercise.exerciseId, kcal: 0 }));
  return exercises.map((exercise, index) => ({
    exerciseId: exercise.exerciseId,
    kcal: netKcal(exercise.met, weightKg, sessionSeconds / 60 * weights[index]! / totalWeight),
  }));
}
