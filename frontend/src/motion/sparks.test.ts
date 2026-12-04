import { describe, expect, it } from 'vitest';
import { sparkVectors } from './sparks';

describe('sparkVectors', () => {
  it('spreads sparks evenly from the top', () => {
    const v = sparkVectors(4, 10);
    expect(v).toHaveLength(4);
    expect(v[0]!.x).toBeCloseTo(0, 5); expect(v[0]!.y).toBeCloseTo(-10, 5);
    expect(v[1]!.x).toBeCloseTo(10, 5); expect(v[1]!.y).toBeCloseTo(0, 5);
  });
  it('returns nothing for zero sparks', () => {
    expect(sparkVectors(0, 10)).toEqual([]);
  });
});
