import { afterEach, describe, expect, it, vi } from 'vitest';
import { setPreviewMode, usePreviewMode } from './previewMode';

vi.mock('zustand', () => ({ useStore: (store: { getState: () => unknown }, selector: (state: never) => unknown) => selector(store.getState() as never) }));

afterEach(() => { setPreviewMode(false); vi.unstubAllGlobals(); });
describe('modo de vista previa', () => {
  it('solo se activa en desarrollo y cuando se habilita', () => {
    vi.stubGlobal('__DEV__', true);
    expect(usePreviewMode()).toBe(false);
    setPreviewMode(true);
    expect(usePreviewMode()).toBe(true);
    vi.stubGlobal('__DEV__', false);
    expect(usePreviewMode()).toBe(false);
  });
});
