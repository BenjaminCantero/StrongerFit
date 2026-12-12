import { BarcodeLookupSchema, type ProductLookup } from '@strongerfit/contracts';
import { apiUrl } from '../../lib/env';
import { getSupabase } from '../../lib/supabase';
import { DataError } from '../../lib/data/errors';

// OFF allows 15 product reads/min/IP. The backend shares a cache and rate budget;
// the phone only calls StrongerFit with its Supabase session.
export function mapBarcodeLookup(json: unknown): ProductLookup {
  const result = BarcodeLookupSchema.parse(json);
  return result.status === 'found'
    ? { status: 'found', product: { ...result.product, code: result.product.barcode } }
    : result;
}

export async function lookupProduct(code: string, signal?: AbortSignal): Promise<ProductLookup> {
  const token = (await getSupabase().auth.getSession()).data.session?.access_token;
  if (!token) throw new Error('Se requiere una sesión válida.');
  const response = await fetch(`${apiUrl.replace(/\/$/, '')}/v1/nutrition/barcode/${encodeURIComponent(code)}`, {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  if (response.status === 404 || response.status === 503) throw new DataError('unavailable');
  if (response.status === 401) throw new DataError('session');
  if (!response.ok) throw new Error(`La consulta de producto respondió ${response.status}.`);
  return mapBarcodeLookup(await response.json());
}
