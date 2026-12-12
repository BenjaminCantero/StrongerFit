import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookupProduct, mapBarcodeLookup } from './openfoodfacts';

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock('../../lib/env', () => ({ apiUrl: 'https://api.example.test/api/' }));
vi.mock('../../lib/supabase', () => ({ getSupabase: () => ({ auth: { getSession } }) }));
const fetchedAt = '2026-12-08T12:00:00.000Z';
const product = { barcode: '3017620422003', name: 'Crema', brand: 'Ferrero',
  per100g: { kcal: 539, protein: 6.3, carbs: 57.5, fat: 30.9 }, servingGrams: 15, servingSize: '15 g',
  unit: 'g', imageUrl: null, source: 'Open Food Facts', license: 'ODbL-1.0', fetchedAt };
beforeEach(() => { getSession.mockResolvedValue({ data: { session: { access_token: 'test-session' } } }); });
afterEach(() => vi.unstubAllGlobals());
describe('barcode backend mapper', () => {
  it('maps the normalized barcode to the existing product model', () => {
    expect(mapBarcodeLookup({ status: 'found', product })).toMatchObject({ status: 'found', product: { ...product, code: product.barcode } });
  });
  it('preserves not-found and incomplete manual fallbacks', () => {
    expect(mapBarcodeLookup({ status: 'not-found', fetchedAt }).status).toBe('not-found');
    expect(mapBarcodeLookup({ status: 'incomplete', name: 'Crema', fetchedAt })).toMatchObject({ status: 'incomplete', name: 'Crema' });
  });
  it('rejects missing nutrients, impossible values and unlicensed payloads', () => {
    for (const invalid of [{ ...product, license: undefined }, { ...product, per100g: { ...product.per100g, fat: 101 } },
      { ...product, per100g: { protein: 1 } }]) {
      expect(() => mapBarcodeLookup({ status: 'found', product: invalid })).toThrow();
    }
  });
  it('calls only the authenticated backend and forwards cancellation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ status: 'found', product }));
    vi.stubGlobal('fetch', fetchMock);
    const signal = new AbortController().signal;
    expect((await lookupProduct(product.barcode, signal)).status).toBe('found');
    expect(fetchMock).toHaveBeenCalledWith(`https://api.example.test/api/v1/nutrition/barcode/${product.barcode}`,
      { headers: { Authorization: 'Bearer test-session' }, signal });
  });
  it('requires a session and propagates backend failures', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(lookupProduct(product.barcode)).rejects.toMatchObject({ kind: 'unavailable' });
    getSession.mockResolvedValue({ data: { session: null } });
    await expect(lookupProduct(product.barcode)).rejects.toThrow('sesión');
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it('identifies a stale deployment instead of blaming the camera or connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(lookupProduct(product.barcode)).rejects.toMatchObject({ kind: 'unavailable' });
  });
});
