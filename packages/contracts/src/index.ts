import { z } from 'zod';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('strongerfit-api'),
  version: z.literal('0.1.0'),
});

export const IdentityResponseSchema = z.object({ id: z.uuid() });

export const ProblemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
});

// Eliminación de cuenta con plazo de gracia (CU-08): 'none' sin solicitud abierta,
// 'pending' con la fecha en que se ejecutará (ISO 8601).
export const AccountDeletionSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('none') }),
  z.object({ status: z.literal('pending'), scheduledFor: z.iso.datetime({ offset: true }) }),
]);

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type IdentityResponse = z.infer<typeof IdentityResponseSchema>;
export type AccountDeletion = z.infer<typeof AccountDeletionSchema>;

export type ScannedProduct = {
  code: string;
  name: string;
  brand: string | null;
  per100g: { kcal: number; protein: number; carbs: number; fat: number };
  servingGrams: number | null;
  imageUrl: string | null;
  unit: 'g' | 'ml';
};
export type ProductLookup =
  | { status: 'found'; product: ScannedProduct }
  | { status: 'not-found' }
  | { status: 'incomplete'; name: string | null };

const GTIN_LENGTHS = [8, 12, 13, 14];

export function normalizeBarcode(raw: string): string {
  return raw.replace(/\D/g, '');
}

// EAN-8, UPC-A, EAN-13 y GTIN-14 con dígito verificador.
export function isValidBarcode(code: string): boolean {
  if (!/^\d+$/.test(code) || !GTIN_LENGTHS.includes(code.length)) return false;
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

const number = (value: unknown): number | null => {
  if (typeof value === 'string' && !value.trim()) return null;
  const parsed = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};
const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown): string | null => typeof value === 'string' && value.trim() ? value.trim() : null;

// Líquido si el envase, la porción o la categoría lo indican; si no, gramos.
const SOLID = /\d\s*(g|kg|mg)\b/i;
const LIQUID = /\d\s*(ml|cl|l)\b/i;
export function detectUnit(product: Record<string, unknown>): ('g' | 'ml') {
  const declared = typeof product.product_quantity_unit === 'string' ? product.product_quantity_unit.trim().toLowerCase() : '';
  if (['ml', 'cl', 'l'].includes(declared)) return 'ml';
  // Un peso declarado manda sobre la categoría (p. ej. bebida en polvo vendida en gramos).
  if (['g', 'kg', 'mg'].includes(declared)) return 'g';
  if ([product.quantity, product.serving_size].some((value) => typeof value === 'string' && SOLID.test(value) && !LIQUID.test(value))) return 'g';
  if ([product.quantity, product.serving_size].some((value) => typeof value === 'string' && LIQUID.test(value))) return 'ml';
  const categories = Array.isArray(product.categories_tags) ? product.categories_tags : [];
  return categories.includes('en:beverages') ? 'ml' : 'g';
}

// Interpreta los campos de producto de Open Food Facts. Sin los cuatro valores por 100 g
// no se registra: preferimos pedir el registro manual antes que inventar ceros.
export function parseProductResponse(json: unknown): ProductLookup {
  const body = (json && typeof json === 'object' ? json : {}) as { status?: unknown; code?: unknown; product?: Record<string, unknown> };
  if (!body.product || typeof body.product !== 'object' || Array.isArray(body.product) || ![1, 'success', 'success_with_warnings'].includes(body.status as string | number)) return { status: 'not-found' };
  const product = body.product;
  // v3.5+ replaces flat nutriments with the normalized aggregated nutrient set.
  const aggregate = record(record(product.nutrition).aggregated_set);
  const v3 = product.nutrition !== undefined;
  const nutrients = record(aggregate.nutrients);
  const legacy = record(product.nutriments);
  const value = (id: string): number | null => v3
    ? number(record(nutrients[id]).value) ?? number(record(nutrients[id]).value_computed)
    : number(legacy[`${id}_100g`]);
  const name = text(product.product_name_es) ?? text(product.product_name);
  const kj = value('energy-kj') ?? value('energy');
  const kcal = value('energy-kcal') ?? (kj === null ? null : kj / 4.184);
  const protein = value('proteins');
  const carbs = value('carbohydrates');
  const fat = value('fat');
  // Never mistake a serving or prepared mix for 100 g of the product as sold.
  if (v3 && (!['100g', '100ml'].includes(String(aggregate.per)) || aggregate.preparation === 'prepared')) {
    return { status: 'incomplete', name };
  }
  const plausible = kcal !== null && kcal <= 950 && [protein, carbs, fat].every((value) => value !== null && value <= 100);
  if (!name || !plausible) return { status: 'incomplete', name };
  const serving = number(product.serving_quantity);
  const front = record(record(product.selected_images).front);
  // The schema documents language/size; deployed servers also return size/language.
  const small = record(front.small);
  const image = text(record(front.es)['200']) ?? text(record(front.best)['200'])
    ?? text(small.es) ?? text(small.best) ?? Object.values(small).map(text).find(Boolean)
    ?? Object.values(front).map((language) => text(record(language)['200'])).find(Boolean) ?? text(product.image_front_small_url);
  return { status: 'found', product: {
    code: text(product.code) ?? text(body.code) ?? '', name,
    brand: text(product.brands)?.split(',')[0]?.trim() ?? null,
    per100g: { kcal: kcal!, protein: protein!, carbs: carbs!, fat: fat! },
    servingGrams: serving && serving <= 2000 ? serving : null,
    imageUrl: image ?? null, unit: v3 ? (aggregate.per === '100ml' ? 'ml' : 'g') : detectUnit(product),
  } };
}


export const BarcodeProductSchema = z.object({
  barcode: z.string().refine(isValidBarcode), name: z.string().min(1), brand: z.string().nullable(),
  per100g: z.object({ kcal: z.number().min(0).max(950), protein: z.number().min(0).max(100),
    carbs: z.number().min(0).max(100), fat: z.number().min(0).max(100) }),
  servingGrams: z.number().positive().max(2000).nullable(), servingSize: z.string().nullable(),
  imageUrl: z.url().nullable(), unit: z.enum(['g', 'ml']),
  source: z.literal('Open Food Facts'), license: z.literal('ODbL-1.0'), fetchedAt: z.iso.datetime({ offset: true }),
});
export const BarcodeLookupSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('found'), product: BarcodeProductSchema }),
  z.object({ status: z.literal('not-found'), fetchedAt: z.iso.datetime({ offset: true }) }),
  z.object({ status: z.literal('incomplete'), name: z.string().nullable(), fetchedAt: z.iso.datetime({ offset: true }) }),
]);
export type BarcodeLookup = z.infer<typeof BarcodeLookupSchema>;
