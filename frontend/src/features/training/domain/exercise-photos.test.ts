import { describe, expect, it } from 'vitest';
import { photoLabel, photosFor, sourceFor } from './exercise-photos';

describe('exercise-photos', () => {
  const images = { 'bench-press': { frames: [1, 2] as const, thumb: 3 } };

  it('devuelve las fotos del ejercicio o undefined', () => {
    expect(photosFor(images, 'bench-press')).toEqual({ frames: [1, 2], thumb: 3 });
    expect(photosFor(images, 'plank-shoulder-tap')).toBeUndefined();
  });

  it('sm usa la miniatura y lg los fotogramas completos', () => {
    expect(sourceFor(images['bench-press'], 'sm')).toBe(3);
    expect(sourceFor(images['bench-press'], 'lg')).toEqual([1, 2]);
  });

  it('describe la foto con nombre y posiciones', () => {
    expect(photoLabel('Plancha frontal')).toBe('Foto: Plancha frontal, posición inicial y final');
  });
});
