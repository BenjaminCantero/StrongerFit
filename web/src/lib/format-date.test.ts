import { describe, expect, it } from 'vitest';
import { formatDate } from './format-date';

describe('formatDate', () => {
  it('usa la hora de Santiago, no UTC', () => {
    // 02:30 UTC del 9 = 23:30 del 8 en Santiago (UTC−3 en diciembre).
    expect(formatDate('2026-12-09T02:30:00.000Z')).toBe('8 de diciembre de 2026');
  });
  it('acepta un desfase explícito', () => {
    expect(formatDate('2026-12-09T15:00:00-03:00')).toBe('9 de diciembre de 2026');
  });
});
