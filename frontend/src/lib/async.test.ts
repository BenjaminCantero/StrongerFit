import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withTimeout } from './async';

describe('withTimeout', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('resuelve el valor si llega antes del límite', async () => {
    const result = withTimeout(Promise.resolve('ok'), 1000, 'fallback');
    await expect(result).resolves.toBe('ok');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('resuelve el fallback si vence el límite', async () => {
    const result = withTimeout(new Promise<string>(() => undefined), 1000, 'fallback');
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toBe('fallback');
  });

  it('propaga el rechazo', async () => {
    const result = withTimeout(Promise.reject(new Error('fallo')), 1000, 'fallback');
    await expect(result).rejects.toThrow('fallo');
    expect(vi.getTimerCount()).toBe(0);
  });
});
