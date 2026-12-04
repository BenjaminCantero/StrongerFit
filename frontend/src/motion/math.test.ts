import { describe, expect, it } from 'vitest';
import { countAt, easeOutCubic, staggerDelay } from './math';
import { STAGGER_MAX, STAGGER_STEP } from './tokens';

describe('staggerDelay', () => {
  it('spaces items by the stagger step', () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(3)).toBe(3 * STAGGER_STEP);
  });
  it('stops animating after the cap', () => {
    expect(staggerDelay(STAGGER_MAX - 1)).toBe((STAGGER_MAX - 1) * STAGGER_STEP);
    expect(staggerDelay(STAGGER_MAX)).toBeNull();
    expect(staggerDelay(-1)).toBeNull();
  });
});

describe('easeOutCubic', () => {
  it('clamps and eases', () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 5);
  });
});

describe('countAt', () => {
  it('interpolates with easing and rounding', () => {
    expect(countAt(0, 100, 0)).toBe(0);
    expect(countAt(0, 100, 1)).toBe(100);
    expect(countAt(0, 100, 0.5)).toBe(88);
    expect(countAt(60, 62.5, 1, 1)).toBe(62.5);
  });
});
