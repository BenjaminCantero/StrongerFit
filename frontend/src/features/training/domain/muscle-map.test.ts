import { describe, expect, it } from 'vitest';
import { defaultSide, muscleSlugs, musclesLabel } from './muscle-map';

describe('muscleSlugs', () => {
  it('maps each muscle to the library slugs', () => {
    expect(muscleSlugs('chest', [])).toEqual([{ slug: 'chest', intensity: 1 }]);
    expect(muscleSlugs('back', [])).toEqual([
      { slug: 'upper-back', intensity: 1 }, { slug: 'trapezius', intensity: 1 }, { slug: 'lower-back', intensity: 1 },
    ]);
    expect(muscleSlugs('core', []).map((part) => part.slug)).toEqual(['abs', 'obliques']);
    expect(muscleSlugs('quads', ['hamstrings', 'glutes', 'calves', 'forearms', 'shoulders', 'biceps', 'triceps']).map((part) => part.slug))
      .toEqual(['quadriceps', 'hamstring', 'gluteal', 'calves', 'forearm', 'deltoids', 'biceps', 'triceps']);
  });

  it('marks secondary muscles with intensity 2', () => {
    expect(muscleSlugs('chest', ['triceps'])).toEqual([{ slug: 'chest', intensity: 1 }, { slug: 'triceps', intensity: 2 }]);
  });

  it('keeps the primary over the secondary without duplicates', () => {
    const parts = muscleSlugs('back', ['back', 'biceps', 'biceps']);
    expect(parts.filter((part) => part.slug === 'trapezius')).toEqual([{ slug: 'trapezius', intensity: 1 }]);
    expect(new Set(parts.map((part) => part.slug)).size).toBe(parts.length);
  });
});

describe('musclesLabel', () => {
  it('lists the primary first and then the secondary muscles', () => {
    expect(musclesLabel('chest', ['triceps', 'shoulders'])).toBe('Trabaja: Pecho (principal), Tríceps, Hombros');
    expect(musclesLabel('core', [])).toBe('Trabaja: Core (principal)');
  });
});

describe('defaultSide', () => {
  it('uses the back view for posterior primaries', () => {
    expect(defaultSide('glutes')).toBe('back');
    expect(defaultSide('chest')).toBe('front');
  });
});
