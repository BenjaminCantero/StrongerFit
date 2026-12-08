import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BarcodeLookupSchema } from '@strongerfit/contracts';
import { createApp } from '../src/app';

const { getUser, maybeSingle, upsert, rpc } = vi.hoisted(() => ({
  getUser: vi.fn(), maybeSingle: vi.fn(), upsert: vi.fn(), rpc: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => {
  const query = { select: () => query, eq: () => query, maybeSingle, upsert };
  return { createClient: () => ({ auth: { getUser }, from: () => query, rpc }) };
});
const code = '3017620422003';
const config = { supabaseUrl: 'https://example.supabase.co', supabaseAnonKey: 'public-test', supabaseServiceRoleKey: 'server-test' };
const headers = { Authorization: 'Bearer test' };
const upstream = {
  status: 'success', product: {
    code, product_name: 'Hazelnut spread', product_name_es: 'Crema de avellanas', brands: 'Ferrero, Other',
    serving_quantity: 15, serving_size: '15 g', selected_images: { front: { es: { '200': 'https://images.openfoodfacts.org/example.jpg' } } },
    nutrition: { aggregated_set: { per: '100g', preparation: 'as_sold', nutrients: {
      'energy-kcal': { value: 539, unit: 'kcal' }, proteins: { value: 6.3, unit: 'g' },
      carbohydrates: { value: 57.5, unit: 'g' }, fat: { value: 30.9, unit: 'g' },
    } } },
  },
};
const request = (app = createApp(config), value = code) => app.request(`/v1/nutrition/barcode/${value}`, { headers });
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  getUser.mockReset().mockResolvedValue({ data: { user: { id: 'user' } }, error: null });
  maybeSingle.mockReset().mockResolvedValue({ data: null, error: null });
  upsert.mockReset().mockResolvedValue({ error: null });
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
  fetchMock = vi.fn().mockImplementation(() => Promise.resolve(Response.json(upstream)));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('GET /v1/nutrition/barcode/:code', () => {
  it('authenticates and requires a backend service key', async () => {
    expect((await createApp(config).request(`/v1/nutrition/barcode/${code}`)).status).toBe(401);
    getUser.mockResolvedValueOnce({ data: { user: null }, error: new Error('expired') });
    expect((await request()).status).toBe(401);
    expect((await request(createApp({ ...config, supabaseServiceRoleKey: undefined }))).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each(['123', 'abcdefgh', '3017620422004', '30176204220031'])('rejects invalid barcode %s before querying', async (invalid) => {
    expect((await request(createApp(config), invalid)).status).toBe(400);
    expect(maybeSingle).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each(['96385074', '036000291452', code, '03017620422003'])('accepts GTIN code %s and returns normalized licensed data', async (valid) => {
    const response = await request(createApp(config), valid);
    expect(response.status).toBe(200);
    const lookup = BarcodeLookupSchema.parse(await response.json());
    expect(lookup).toMatchObject({ status: 'found', product: { barcode: valid, name: 'Crema de avellanas', brand: 'Ferrero',
      source: 'Open Food Facts', license: 'ODbL-1.0', servingGrams: 15, servingSize: '15 g',
      imageUrl: 'https://images.openfoodfacts.org/example.jpg',
      per100g: { kcal: 539, protein: 6.3, carbs: 57.5, fat: 30.9 } } });
    expect(fetchMock.mock.calls[0][0]).toContain(`/api/v3.6/product/${valid}?lc=es&fields=`);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ headers: { 'User-Agent': 'StrongerFit/0.1.0 (contact via app)' }, redirect: 'error' });
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    const saved = upsert.mock.calls[0][0];
    expect(Date.parse(saved.expires_at) - Date.parse(saved.fetched_at)).toBe(90 * 86_400_000);
    expect(rpc).toHaveBeenCalledWith('reserve_barcode_request');
  });
  it.each(['serving', 'invalid'])('rejects v3 nutrition referenced per %s', async (per) => {
    fetchMock.mockResolvedValue(Response.json({ ...upstream, product: { ...upstream.product,
      nutrition: { aggregated_set: { ...upstream.product.nutrition.aggregated_set, per } } } }));
    expect(await (await request()).json()).toMatchObject({ status: 'incomplete' });
  });
  it('uses the v3 per-100ml basis for liquids', async () => {
    fetchMock.mockResolvedValue(Response.json({ ...upstream, product: { ...upstream.product,
      nutrition: { aggregated_set: { ...upstream.product.nutrition.aggregated_set, per: '100ml' } } } }));
    expect(await (await request()).json()).toMatchObject({ status: 'found', product: { unit: 'ml' } });
  });
  it('negative-caches an absent product for one day', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
    const response = await request();
    expect(await response.json()).toMatchObject({ status: 'not-found', fetchedAt: expect.any(String) });
    const saved = upsert.mock.calls[0][0];
    expect(Date.parse(saved.expires_at) - Date.parse(saved.fetched_at)).toBe(86_400_000);
  });
  it('preserves plausibility checks and the incomplete fallback', async () => {
    fetchMock.mockResolvedValue(Response.json({ ...upstream, product: { ...upstream.product,
      nutrition: { aggregated_set: { ...upstream.product.nutrition.aggregated_set, nutrients: {
        ...upstream.product.nutrition.aggregated_set.nutrients, proteins: { value: 101, unit: 'g' } } } } } }));
    expect(await (await request()).json()).toMatchObject({ status: 'incomplete', name: 'Crema de avellanas' });
    expect(upsert.mock.calls[0][0].payload.status).toBe('incomplete');
  });
  it.each(['found', 'not-found'] as const)('serves a fresh %s cache entry without spending a slot', async (status) => {
    const found = await (await request()).json();
    const payload = status === 'found' ? found : { status, fetchedAt: new Date().toISOString() };
    maybeSingle.mockResolvedValue({ data: { payload, expires_at: new Date(Date.now() + 10000).toISOString() }, error: null });
    fetchMock.mockClear(); rpc.mockClear(); upsert.mockClear();
    expect(await (await request()).json()).toEqual(payload);
    expect(fetchMock).not.toHaveBeenCalled(); expect(rpc).not.toHaveBeenCalled(); expect(upsert).not.toHaveBeenCalled();
  });
  it('refreshes expired cache entries', async () => {
    maybeSingle.mockResolvedValue({ data: { payload: { status: 'not-found' }, expires_at: new Date(Date.now() - 1).toISOString() }, error: null });
    expect((await request()).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it('coalesces simultaneous scans in this backend instance', async () => {
    const app = createApp(config);
    const responses = await Promise.all([request(app), request(app)]);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it.each([429, 500, 503])('retries upstream %s with backoff and reserves each attempt', async (status) => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status, headers: { 'Retry-After': '6' } }));
    const result = request();
    await vi.advanceTimersByTimeAsync(5_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect((await result).status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it('bounds retries for repeated 429 responses and never negative-caches failures', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response(null, { status: 429 })));
    const result = request();
    await vi.advanceTimersByTimeAsync(15_000);
    expect((await result).status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(upsert).not.toHaveBeenCalled();
  });
  it('retries timeouts with a bounded backoff and leaves the cache empty', async () => {
    fetchMock.mockRejectedValue(new DOMException('Timed out', 'TimeoutError'));
    const result = request();
    await vi.advanceTimersByTimeAsync(15_000);
    expect((await result).status).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(upsert).not.toHaveBeenCalled();
  });
  it('honors a long Retry-After without retrying early', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 429, headers: { 'Retry-After': '60' } }));
    const response = await request();
    expect(response.status).toBe(503);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(fetchMock).toHaveBeenCalledOnce(); expect(upsert).not.toHaveBeenCalled();
  });
  it.each([{ data: false, error: null }, { data: null, error: new Error('database unavailable') }])('fails closed if the global budget is unavailable', async (slot) => {
    rpc.mockResolvedValue(slot);
    const response = await request();
    expect(response.status).toBe(503); expect(response.headers.get('Retry-After')).toBe('5');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('fails closed on cache read or write errors', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: new Error('database unavailable') });
    expect((await request()).status).toBe(503); expect(fetchMock).not.toHaveBeenCalled();
    upsert.mockResolvedValue({ error: new Error('database unavailable') });
    expect((await request()).status).toBe(503);
  });
  it.each([{ status: 'failure' }, {}, { status: 'success', product: [] }])('does not cache malformed upstream data', async (body) => {
    fetchMock.mockResolvedValue(Response.json(body));
    expect((await request()).status).toBe(503); expect(upsert).not.toHaveBeenCalled();
  });
  it('documents the authenticated contract, including the Edge Function prefix', async () => {
    const app = createApp({ ...config, basePath: '/api' });
    const spec = await (await app.request('/api/openapi.json')).json();
    expect(spec.paths['/api/v1/nutrition/barcode/{code}'].get.security).toEqual([{ bearerAuth: [] }]);
    expect(spec.paths['/api/v1/nutrition/barcode/{code}'].get.responses['400']).toBeDefined();
  });
});
