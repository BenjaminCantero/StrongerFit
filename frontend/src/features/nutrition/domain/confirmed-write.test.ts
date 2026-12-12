import { describe, expect, it, vi } from 'vitest';
import { confirmedWrite } from './confirmed-write';

describe('confirmed meal plan writes', () => {
  it('retains the proposal and withholds success while the server is pending', async () => {
    let resolve!: () => void;
    const confirmed = vi.fn();
    const failed = vi.fn();
    const pending = confirmedWrite(() => new Promise<void>((done) => { resolve = done; }), confirmed, failed);
    expect(confirmed).not.toHaveBeenCalled();
    resolve();
    await pending;
    expect(confirmed).toHaveBeenCalledOnce();
    expect(failed).not.toHaveBeenCalled();
  });
  it('a failed write withholds confirmation and surfaces the error for retry', async () => {
    const failure = new Error('unavailable');
    const confirmed = vi.fn();
    const failed = vi.fn();
    await confirmedWrite(() => Promise.reject(failure), confirmed, failed);
    expect(confirmed).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledWith(failure);
    await confirmedWrite(() => Promise.resolve(), confirmed, failed);
    expect(confirmed).toHaveBeenCalledOnce();
  });
});
