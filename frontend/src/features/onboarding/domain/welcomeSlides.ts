// Contenido y navegación del carrusel de Bienvenida. Sin React: se prueba con vitest.

export type WelcomeIcon = 'barbell-outline' | 'restaurant-outline' | 'trending-up-outline' | 'flag-outline';

export type WelcomeSlide = {
  id: string;
  icon: WelcomeIcon;
  eyebrow: string;
  title: string;
  text: string;
  points: readonly string[];
};

export const welcomeSlides: readonly WelcomeSlide[] = [
  {
    id: 'training',
    icon: 'barbell-outline',
    eyebrow: 'Entrenamiento',
    title: 'Rutinas a tu medida',
    text: 'Armamos tu plan según dónde entrenas, cuántos días tienes y qué músculos quieres priorizar.',
    points: [
      'Se adapta a tu equipo y a tus lesiones',
      'Sesión guiada con descanso entre series',
      'Sugiere cuánto peso subir cada semana',
    ],
  },
  {
    id: 'nutrition',
    icon: 'restaurant-outline',
    eyebrow: 'Alimentación',
    title: 'Nutrición clara',
    text: 'Registra lo que comes y mira cuánto te falta para tus metas del día.',
    points: [
      'Metas de calorías y nutrientes',
      'Busca alimentos o escanea el código de barras',
      'Plan de comidas de la semana que puedes ajustar',
    ],
  },
  {
    id: 'progress',
    icon: 'trending-up-outline',
    eyebrow: 'Progreso',
    title: 'Progreso real',
    text: 'Ve cómo avanzas con datos tuyos, sin conclusiones apresuradas.',
    points: [
      'Peso con tendencia y línea hacia tu meta',
      'Cargas y récords por ejercicio',
      'Constancia semanal y descanso',
    ],
  },
  {
    id: 'start',
    icon: 'flag-outline',
    eyebrow: 'Cómo empezar',
    title: 'Tu camino en 3 pasos',
    text: 'Recomendaciones claras que tú decides si adoptar.',
    points: [
      'Cuéntanos cómo entrenas: unos 3 minutos',
      'Revisa tus rutinas y metas sugeridas',
      'Úsala sin cuenta o sincroniza en la nube',
    ],
  },
];

const clamp = (index: number, count: number) => Math.max(0, Math.min(index, count - 1));

export const lastSlide = (count: number) => Math.max(0, count - 1);
export const isLastSlide = (index: number, count: number) => index >= lastSlide(count);
export const nextSlide = (index: number, count: number) => clamp(index + 1, count);

// Slide visible según el desplazamiento horizontal del carrusel.
export function slideFromOffset(offsetX: number, width: number, count: number) {
  if (width <= 0) return 0;
  return clamp(Math.round(offsetX / width), count);
}
