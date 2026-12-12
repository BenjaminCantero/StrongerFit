import { muscleLabels, type Muscle } from '@strongerfit/training-engine';

// Slugs de react-native-body-highlighter (unión `Slug` de la librería).
export type MuscleSlug = 'abs' | 'biceps' | 'calves' | 'chest' | 'deltoids' | 'forearm' | 'gluteal' | 'hamstring'
  | 'lower-back' | 'obliques' | 'quadriceps' | 'trapezius' | 'triceps' | 'upper-back';
export type MuscleIntensity = 1 | 2;
export type MuscleHighlight = { slug: MuscleSlug; intensity: MuscleIntensity };

const slugsByMuscle: Record<Muscle, MuscleSlug[]> = {
  chest: ['chest'], back: ['upper-back', 'trapezius', 'lower-back'], shoulders: ['deltoids'], biceps: ['biceps'],
  triceps: ['triceps'], forearms: ['forearm'], quads: ['quadriceps'], hamstrings: ['hamstring'], glutes: ['gluteal'],
  calves: ['calves'], core: ['abs', 'obliques'],
};

const backMuscles: readonly Muscle[] = ['back', 'hamstrings', 'glutes', 'calves', 'triceps'];

// Intensidad 1 = principal, 2 = secundario. El principal gana sobre el secundario y no hay slugs repetidos.
export function muscleSlugs(primary: Muscle, secondary: Muscle[]): MuscleHighlight[] {
  const result = new Map<MuscleSlug, MuscleIntensity>();
  for (const slug of slugsByMuscle[primary]) result.set(slug, 1);
  for (const muscle of secondary) for (const slug of slugsByMuscle[muscle]) if (!result.has(slug)) result.set(slug, 2);
  return [...result].map(([slug, intensity]) => ({ slug, intensity }));
}

export function musclesLabel(primary: Muscle, secondary: Muscle[]): string {
  const others = [...new Set(secondary)].filter((muscle) => muscle !== primary).map((muscle) => muscleLabels[muscle]);
  return `Trabaja: ${[`${muscleLabels[primary]} (principal)`, ...others].join(', ')}`;
}

// Vista compacta: de espalda si el músculo principal se ve por detrás.
export function defaultSide(primary: Muscle): 'front' | 'back' {
  return backMuscles.includes(primary) ? 'back' : 'front';
}
