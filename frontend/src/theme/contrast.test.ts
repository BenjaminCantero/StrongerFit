import { describe, expect, it } from 'vitest';
import tokens from './tokens.json';
import { CONTRAST_PAIRS, contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });
});

describe('AC2 palette', () => {
  it.each(CONTRAST_PAIRS)('$fg on $bg meets $min:1', ({ fg, bg, min }) => {
    const colors = tokens.colors as Record<string, string>;
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(min);
  });

  it('declares the new AC2 tokens', () => {
    expect(tokens.colors).toMatchObject({
      hero: '#0F2A1E', heroText: '#F2F7EE', heroTrack: '#24473A',
      accent: '#C6F432', data: '#2D4BF0', dataSoft: '#DCE3FF',
    });
  });
});
