import type { FoodEntry, MealId, Nutrients, QuantityUnit } from './food-entry';

import { isValidBarcode, normalizeBarcode, type ScannedProduct, type ProductLookup } from '@strongerfit/contracts';
export { isValidBarcode, normalizeBarcode, detectUnit, parseProductResponse, type ScannedProduct, type ProductLookup } from '@strongerfit/contracts';

export function parseGrams(value: string): number | null {
  const grams = Number(value.trim().replace(',', '.'));
  return Number.isFinite(grams) && grams > 0 && grams <= 2000 ? grams : null;
}

export function productNutrients(product: ScannedProduct, grams: number): Nutrients {
  const factor = grams / 100;
  return { kcal: product.per100g.kcal * factor, protein: product.per100g.protein * factor,
    carbs: product.per100g.carbs * factor, fat: product.per100g.fat * factor };
}

export function productEntry(product: ScannedProduct, grams: number, meal: MealId, unit: QuantityUnit): FoodEntry {
  const nutrients = productNutrients(product, grams);
  const name = product.brand && !product.name.toLowerCase().includes(product.brand.toLowerCase()) ? `${product.name} (${product.brand})` : product.name;
  return { id: 0, meal, items: [{ foodId: `off:${product.code}`, name, grams, unit, nutrients }], nutrients };
}

// Estado de la pantalla: un solo código en vuelo; los resultados de un código anterior se ignoran.
export type BarcodeState =
  | { phase: 'scanning' }
  | { phase: 'looking-up'; code: string }
  | { phase: 'found'; code: string; product: ScannedProduct; grams: string; unit: QuantityUnit }
  | { phase: 'not-found'; code: string }
  | { phase: 'incomplete'; code: string; name: string | null }
  | { phase: 'error'; code: string };
export type BarcodeAction =
  | { type: 'scanned'; code: string }
  | { type: 'resolved'; code: string; lookup: ProductLookup }
  | { type: 'failed'; code: string }
  | { type: 'set-grams'; value: string }
  | { type: 'adjust-grams'; delta: number }
  | { type: 'set-unit'; unit: QuantityUnit }
  | { type: 'rescan' };

export function barcodeReducer(state: BarcodeState, action: BarcodeAction): BarcodeState {
  switch (action.type) {
    case 'scanned': {
      const code = normalizeBarcode(action.code);
      return (state.phase === 'scanning' || state.phase === 'error') && isValidBarcode(code) ? { phase: 'looking-up', code } : state;
    }
    case 'resolved': {
      if (state.phase !== 'looking-up' || state.code !== action.code) return state;
      const { lookup } = action;
      if (lookup.status === 'found') {
        const grams = lookup.product.servingGrams ?? 100;
        return { phase: 'found', code: state.code, product: { ...lookup.product, code: lookup.product.code || state.code }, grams: String(grams).replace('.', ','), unit: lookup.product.unit };
      }
      return lookup.status === 'not-found' ? { phase: 'not-found', code: state.code } : { phase: 'incomplete', code: state.code, name: lookup.name };
    }
    case 'failed':
      return state.phase === 'looking-up' && state.code === action.code ? { phase: 'error', code: state.code } : state;
    case 'set-grams':
      return state.phase === 'found' ? { ...state, grams: action.value.replace(/[^\d.,]/g, '').slice(0, 7) } : state;
    case 'set-unit':
      return state.phase === 'found' ? { ...state, unit: action.unit } : state;
    case 'adjust-grams': {
      if (state.phase !== 'found') return state;
      const next = Math.min(2000, Math.max(1, Math.round((parseGrams(state.grams) ?? 0) + action.delta)));
      return { ...state, grams: String(next) };
    }
    case 'rescan':
      return { phase: 'scanning' };
  }
}
