import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio, parseTokens } from './contrast';

const tokens = parseTokens(readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8'));

// Pares texto/fondo que usa el sitio. 4.5 = texto normal; 3 = titulares ≥ 24 px, contornos de foco.
const PAIRS: readonly [fg: string, bg: string, min: number][] = [
  ['cream', 'forest', 4.5],
  ['honey', 'forest', 4.5],
  ['copper', 'forest', 4.5],
  ['forest', 'honey', 4.5],
  ['forest', 'honey-hover', 4.5],
  ['forest', 'sand', 4.5],
  ['forest', 'card', 4.5],
  ['cream', 'forest-hover', 4.5],
  ['copper-text', 'sand', 4.5],
  ['copper-text', 'card', 4.5],
  ['muted', 'sand', 4.5],
  ['muted', 'card', 4.5],
  ['error', 'sand', 4.5],
  ['error', 'card', 4.5],
  ['disabled-text', 'forest-line', 4.5],
  ['green', 'sand', 3],
  ['green', 'card', 3],
  ['honey', 'forest', 3], // foco sobre oscuro
  ['forest', 'sand', 3], // foco sobre claro
];

describe('contraste de la paleta web (WCAG 2.2 AA)', () => {
  it('calcula la razón WCAG', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });

  it.each(PAIRS)('%s sobre %s ≥ %s', (fg, bg, min) => {
    expect(tokens[fg], `falta --${fg}`).toMatch(/^#[0-9A-F]{6}$/i);
    expect(tokens[bg], `falta --${bg}`).toMatch(/^#[0-9A-F]{6}$/i);
    expect(contrastRatio(tokens[fg]!, tokens[bg]!)).toBeGreaterThanOrEqual(min);
  });
});
