import { STAGGER_MAX, STAGGER_STEP } from './tokens';

// Retardo de entrada escalonada; null = el elemento aparece sin animación (más allá del tope).
export function staggerDelay(index: number): number | null {
  if (index < 0 || index >= STAGGER_MAX) return null;
  return index * STAGGER_STEP;
}

export function easeOutCubic(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

// Valor de un contador animado en el instante t (0–1).
export function countAt(from: number, to: number, t: number, decimals = 0) {
  const factor = 10 ** decimals;
  return Math.round((from + (to - from) * easeOutCubic(t)) * factor) / factor;
}
