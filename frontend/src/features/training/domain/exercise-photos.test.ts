import { describe, expect, it } from 'vitest';
import { framesFor, photoLabel } from './exercise-photos';

describe('exercise-photos', () => {
  it('devuelve las dos fotos del ejercicio o undefined', () => {
    const images = { 'bench-press': [1, 2] as const };
    expect(framesFor(images, 'bench-press')).toEqual([1, 2]);
    expect(framesFor(images, 'plank-shoulder-tap')).toBeUndefined();
  });

  it('describe la foto con nombre y posiciones', () => {
    expect(photoLabel('Plancha frontal')).toBe('Foto: Plancha frontal, posición inicial y final');
  });
});
