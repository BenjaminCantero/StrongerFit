import { createRoute, type OpenAPIHono, z } from '@hono/zod-openapi';
import { BarcodeLookupSchema, isValidBarcode, parseProductResponse, ProblemSchema, type BarcodeLookup } from '@strongerfit/contracts';
import { createClient } from '@supabase/supabase-js';
import type { ApiConfig } from '../lib/config.ts';
import { problem } from '../lib/problem.ts';
import { type AuthEnv, requireAuth } from '../middleware/auth.ts';

const FIELDS = ['code', 'product_name_es', 'product_name', 'brands', 'nutrition', 'serving_quantity',
  'serving_size', 'selected_images', 'product_quantity_unit', 'quantity', 'categories_tags'].join(',');
const DAY = 86_400_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

class LookupUnavailable extends Error {
  constructor(readonly retryAfter = 5) { super('Barcode lookup unavailable'); }
}

export function registerBarcode(app: OpenAPIHono<AuthEnv>, config: ApiConfig) {
  // Coalesce concurrent scans in one instance; PostgreSQL also limits all instances together.
  const pending = new Map<string, Promise<BarcodeLookup>>();
  app.use('/v1/nutrition/barcode/*', requireAuth(config));
  app.openapi(createRoute({
    method: 'get', path: '/v1/nutrition/barcode/{code}', tags: ['Nutrición'],
    summary: 'Consultar un producto envasado con caché compartida', security: [{ bearerAuth: [] }],
    request: { params: z.object({ code: z.string().refine(isValidBarcode) }) },
    responses: {
      200: { description: 'Producto encontrado, ausente o incompleto', content: { 'application/json': { schema: BarcodeLookupSchema } } },
      ...Object.fromEntries([400, 401, 503].map((status) => [status, {
        description: 'Solicitud inválida, sesión inválida o servicio temporalmente no disponible',
        content: { 'application/problem+json': { schema: ProblemSchema } },
      }])),
    },
  }), async (c) => {
    if (!config.supabaseUrl || !config.supabaseServiceRoleKey) {
      return problem(c, 503, 'Servicio no disponible', 'La consulta de productos aún no está configurada.') as never;
    }
    const code = c.req.valid('param').code;
    let lookup = pending.get(code);
    if (!lookup) {
      lookup = lookupBarcode(config, code);
      pending.set(code, lookup);
    }
    try {
      return c.json(await lookup, 200);
    } catch (error) {
      c.header('Retry-After', String(error instanceof LookupUnavailable ? error.retryAfter : 5));
      return problem(c, 503, 'Consulta no disponible', 'Inténtalo más tarde o registra los datos de la etiqueta manualmente.') as never;
    } finally {
      if (pending.get(code) === lookup) pending.delete(code);
    }
  });
}

async function lookupBarcode(config: ApiConfig, code: string): Promise<BarcodeLookup> {
  const db = createClient(config.supabaseUrl!, config.supabaseServiceRoleKey!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const cached = await db.from('barcode_cache').select('payload, expires_at').eq('code', code).maybeSingle();
  if (cached.error) throw new LookupUnavailable();
  if (cached.data && Date.parse(cached.data.expires_at) > Date.now()) {
    const parsed = BarcodeLookupSchema.safeParse(cached.data.payload);
    if (parsed.success) return parsed.data;
  }

  let response: Response | undefined;
  let remainingSlotWait = 8_000;
  for (let attempt = 0; attempt < 3; attempt++) {
    // Every upstream attempt still needs an atomic reservation across all replicas.
    // Share at most eight seconds of queue waiting across this lookup's retries.
    while (true) {
      const slot = await db.rpc('reserve_barcode_request');
      if (slot.error) throw new LookupUnavailable();
      if (slot.data === true) break;
      if (remainingSlotWait <= 0) throw new LookupUnavailable();
      const budget = await db.from('barcode_request_budget').select('next_request_at').eq('id', true).maybeSingle();
      const nextRequestAt = Date.parse(budget.data?.next_request_at);
      if (budget.error || !Number.isFinite(nextRequestAt)) throw new LookupUnavailable();
      const waitStarted = Date.now();
      await sleep(Math.min(remainingSlotWait, 1_000, Math.max(100, nextRequestAt - waitStarted)));
      remainingSlotWait -= Date.now() - waitStarted;
    }
    try {
      response = await fetch(`https://world.openfoodfacts.org/api/v3.6/product/${code}?lc=es&fields=${FIELDS}`, {
        headers: { 'User-Agent': 'StrongerFit/0.1.0 (contact via app)' },
        signal: AbortSignal.timeout(5_000), redirect: 'error',
      });
    } catch {
      if (attempt === 2) throw new LookupUnavailable();
      await sleep(5_000 * 2 ** attempt);
      continue;
    }
    if (response.status !== 429 && response.status < 500) break;
    const retryAfter = response.headers.get('Retry-After');
    const seconds = retryAfter === null ? 0 : Number(retryAfter);
    const requestedDelay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter!) - Date.now();
    // Long cooldowns are surfaced to the caller instead of keeping an edge request alive.
    await response.body?.cancel();
    if (requestedDelay > 10_000 || attempt === 2) throw new LookupUnavailable(Math.max(5, Math.ceil(requestedDelay / 1000) || 0));
    await sleep(Math.max(5_000 * 2 ** attempt, requestedDelay || 0));
  }
  if (!response) throw new LookupUnavailable();
  const fetchedAt = new Date().toISOString();
  let result: BarcodeLookup;
  if (response.status === 404) {
    await response.body?.cancel();
    result = { status: 'not-found', fetchedAt };
  } else {
    if (!response.ok) throw new LookupUnavailable();
    const body = await response.json();
    // A malformed response or v3 failure must never poison the negative cache.
    if (!['success', 'success_with_warnings'].includes(body?.status) || !body.product ||
      typeof body.product !== 'object' || Array.isArray(body.product)) throw new LookupUnavailable();
    const parsed = parseProductResponse(body);
    if (parsed.status === 'not-found') throw new LookupUnavailable();
    result = parsed.status === 'incomplete' ? { ...parsed, fetchedAt } : {
      status: 'found', product: {
        ...parsed.product, barcode: code,
        servingSize: typeof body.product.serving_size === 'string' ? body.product.serving_size : null,
        source: 'Open Food Facts', license: 'ODbL-1.0', fetchedAt,
      },
    };
  }
  result = BarcodeLookupSchema.parse(result);
  const expiresAt = new Date(Date.now() + DAY * (result.status === 'found' ? 90 : 1)).toISOString();
  try {
    const saved = await db.from('barcode_cache').upsert({ code, payload: result, fetched_at: fetchedAt, expires_at: expiresAt });
    if (saved.error) console.error('Barcode cache write failed', saved.error);
  } catch (error) {
    console.error('Barcode cache write failed', error);
  }
  return result;
}
