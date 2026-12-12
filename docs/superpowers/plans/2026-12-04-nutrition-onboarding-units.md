# Nutrition Onboarding and Units Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Help first-time users with a guided welcome, a clear "Agregar comida" entry point, plain language, and teaching empty states. Show scanned drinks in ml and solids in g.

**Architecture:**
- Pure domain functions with Vitest tests: unit detection, the meal chosen by hour of day, and help copy.
- UI work in `frontend/src/features/nutrition`.
- One additive DB column, `food_logs.unit`.
- The welcome flag is stored on the device with `storage/keyValue`.

**Tech Stack:** Expo SDK 58, React Native 0.88, Supabase Postgres + pgTAP, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-nutrition-onboarding-units-design.md`

## Global Constraints

- All user-facing copy is in Spanish, warm, and plain. Do not use "macros" or "minuta" in the UI.
- Code comments are in Spanish. Commit messages are in English and follow Conventional Commits.
- Steps and options behind `features.barcode` / `features.foodPhoto` are hidden when the flag is off.
- Reduce motion is respected. Use the existing `src/motion` primitives and do not add new animation code.
- Quantities in both units must stay between 1 and 2000.
- No `service_role` in the frontend. Mock data only under `__DEV__`.
- Verify from the repo root after each task:
  - `npm run check`
  - for DB tasks: `npm run db:test` and `npm run test:integration`
  - for UI tasks: `cd frontend && npm run export`, then `npm run scan:bundle`

---

### Task 1: `food_logs.unit` column (DB)

**Files:**
- Create: `backend/supabase/migrations/20261204000001_food_log_unit.sql`
- Modify: `backend/supabase/tests/database/30_nutrition_progress.test.sql`
- Regenerate: `packages/contracts/src/database.types.ts` with `npm run db:types`

- [ ] **Step 1: Write the failing pgTAP assertions.** Add them to `30_nutrition_progress.test.sql` and bump `plan(n)` by 3:

```sql
select has_column('public', 'food_logs', 'unit', 'food_logs tiene unidad');
select col_default_is('public', 'food_logs', 'unit', 'g', 'la unidad por defecto es g');
select throws_ok($$ insert into public.food_logs (entry_id, logged_on, meal, food_id, food_name, grams, kcal, protein_g, carbs_g, fat_g, source, source_version, catalog_version, license, unit)
  values (gen_random_uuid(), current_date, 'lunch', 'x', 'x', 100, 1, 1, 1, 1, 'x', '1', '1', 'x', 'oz') $$, '23514', null, 'solo g o ml');
```

Adapt the insert so it runs as the test's authenticated user, following the file's existing pattern for inserts. Also check which `food_logs` columns are required: read the create table in `20261124000004_nutrition_progress.sql` and `20261126000007_nutrition_writes.sql`.

- [ ] **Step 2:** Run `npm run db:test`. Expected: the new assertions FAIL.

- [ ] **Step 3: Write the migration.**

```sql
-- Unidad de la cantidad registrada: g para sólidos, ml para líquidos (productos escaneados).
-- Los registros anteriores quedan en g.
alter table public.food_logs add column unit text not null default 'g' check (unit in ('g', 'ml'));
```

- [ ] **Step 4:** Run `npm run db:test`, then `npm run db:types`, then `npm run test:integration`. Expected: PASS, and `database.types.ts` now has `unit` in the `food_logs` Row, Insert, and Update types.

- [ ] **Step 5: Commit**

```bash
git add backend/supabase packages/contracts/src/database.types.ts
git commit -m "feat(db): store g or ml unit on food log rows"
```

---

### Task 2: Detect and carry the unit through the barcode flow and the diary

**Files:**
- Modify: `frontend/src/features/nutrition/domain/barcode.ts`, `domain/barcode.test.ts`
- Modify: `frontend/src/features/nutrition/openfoodfacts.ts` (the `FIELDS` list)
- Modify: `frontend/src/features/nutrition/domain/food-entry.ts` (add `unit` to the item type; catalogue foods use `'g'`)
- Modify: `frontend/src/features/nutrition/data/nutrition.mappers.ts`, `data/nutrition.mappers.test.ts`
- Modify: `frontend/src/features/nutrition/components/DiaryMealCard.tsx` (show the unit)
- Modify: `frontend/src/features/nutrition/BarcodeScreen.tsx` (g/ml toggle, unit-aware labels)
- Also fix every other place `tsc` flags after `unit` becomes a required field on items, such as the preview data and fixtures. Use `'g'` there.

**Interfaces:**
- Produces:
  - `export type QuantityUnit = 'g' | 'ml'` in `domain/food-entry.ts`
  - item type: `{ foodId; name; grams; unit: QuantityUnit; nutrients }`. The column keeps the name `grams` to stay compatible, and in the UI it means "cantidad".
  - `ScannedProduct.unit: QuantityUnit`
  - `detectUnit(product: Record<string, unknown>): QuantityUnit`
  - `BarcodeState` `found` gains `unit: QuantityUnit`
  - action `{ type: 'set-unit'; unit: QuantityUnit }`
  - `productEntry(product, grams, meal, unit)`

- [ ] **Step 1: Write the failing tests** in `domain/barcode.test.ts`

```ts
describe('detectUnit', () => {
  it('reads the declared quantity unit', () => {
    expect(detectUnit({ product_quantity_unit: 'ml' })).toBe('ml');
    expect(detectUnit({ product_quantity_unit: 'CL' })).toBe('ml');
    expect(detectUnit({ product_quantity_unit: 'g' })).toBe('g');
  });
  it('reads quantity and serving text', () => {
    expect(detectUnit({ quantity: '1,5 L' })).toBe('ml');
    expect(detectUnit({ serving_size: '250 ml' })).toBe('ml');
    expect(detectUnit({ quantity: '500 g' })).toBe('g');
  });
  it('treats beverages as liquid', () => {
    expect(detectUnit({ categories_tags: ['en:beverages', 'en:sodas'] })).toBe('ml');
  });
  it('defaults to grams when nothing says otherwise', () => {
    expect(detectUnit({})).toBe('g');
    expect(detectUnit({ quantity: 'pack familiar' })).toBe('g');
  });
});

describe('barcodeReducer unit', () => {
  it('starts with the detected unit and lets the person change it', () => {
    const product = { code: '7801234567893', name: 'Jugo', brand: null, per100g: { kcal: 40, protein: 0, carbs: 10, fat: 0 }, servingGrams: 200, imageUrl: null, unit: 'ml' as const };
    let state = barcodeReducer({ phase: 'looking-up', code: '7801234567893' }, { type: 'resolved', code: '7801234567893', lookup: { status: 'found', product } });
    expect(state).toMatchObject({ phase: 'found', unit: 'ml', grams: '200' });
    state = barcodeReducer(state, { type: 'set-unit', unit: 'g' });
    expect(state).toMatchObject({ phase: 'found', unit: 'g', grams: '200' });
  });
});
```

Also extend the existing `parseProductResponse` test, or add one, so that a payload with `product_quantity_unit: 'ml'` yields `product.unit === 'ml'`. Use a real-looking EAN that passes `isValidBarcode` (compute it, or reuse one already in the test file).

- [ ] **Step 2:** Run `npx vitest run frontend/src/features/nutrition/domain/barcode.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement it in `domain/barcode.ts`**

```ts
// Líquido si el envase, la porción o la categoría lo indican; si no, gramos.
const LIQUID = /\d\s*(ml|cl|l)\b/i;
export function detectUnit(product: Record<string, unknown>): QuantityUnit {
  const declared = typeof product.product_quantity_unit === 'string' ? product.product_quantity_unit.trim().toLowerCase() : '';
  if (['ml', 'cl', 'l'].includes(declared)) return 'ml';
  if ([product.quantity, product.serving_size].some((value) => typeof value === 'string' && LIQUID.test(value))) return 'ml';
  const categories = Array.isArray(product.categories_tags) ? product.categories_tags : [];
  return categories.includes('en:beverages') ? 'ml' : 'g';
}
```

- Import `QuantityUnit` from `./food-entry`.
- In `parseProductResponse`, add `unit: detectUnit(product)` to the found product.
- In the reducer:
  - the `found` state carries `unit: lookup.product.unit`;
  - add `case 'set-unit': return state.phase === 'found' ? { ...state, unit: action.unit } : state;`
- `productEntry` takes `unit` and puts it on the item.
- In `openfoodfacts.ts`, add `'product_quantity_unit', 'quantity', 'serving_size', 'categories_tags'` to `FIELDS`.

- [ ] **Step 4: Mapper.**
  - Writes send `unit: item.unit`.
  - Reads map `unit: row.unit === 'ml' ? 'ml' : 'g'`.
  - Add the round trip to `nutrition.mappers.test.ts`: one `ml` item written, then read back as `ml`.

- [ ] **Step 5: UI.**
  - `DiaryMealCard`: replace `{formatGrams(item.grams)} g` with `{formatGrams(item.grams)} {item.unit}`.
  - `BarcodeScreen`:
    - Add a two-option segmented control, using `ChoiceChips` if it fits (read `components/ui/ChoiceChips.tsx`), labelled "Gramos (g)" and "Mililitros (ml)", which dispatches `set-unit`.
    - Every "g" label on that screen uses `state.unit`. This covers the input suffix, the "por 100 g" text, and the step buttons.
    - Pass `state.unit` to `productEntry`.

- [ ] **Step 6:** Run `npm run check`, `npm run test:integration`, `cd frontend && npm run export`, then `npm run scan:bundle`. Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/features/nutrition packages
git commit -m "feat(nutrition): show scanned drinks in ml and solids in g"
```

---

### Task 3: Guided welcome

**Files:**
- Create: `frontend/src/features/nutrition/welcome.ts` (flag helpers)
- Create: `frontend/src/features/nutrition/components/NutritionWelcome.tsx`
- Modify: `frontend/src/features/nutrition/NutritionScreen.tsx` (adds an `onShowWelcome` prop, or local state, plus the "¿Cómo funciona?" header link)
- Modify: the route or container that renders `NutritionScreen`. Find it with `grep -rn "<NutritionScreen" frontend/src`. It opens the welcome on first visit and wires the final CTA to the add-food sheet from Task 4. Until Task 4 lands, the CTA calls the existing `onAdd(mealForHour(...))`. Task 4 will rewire it.

**Interfaces:**
- Produces:
  - `export const WELCOME_KEY = 'nutrition.welcomeSeen'`
  - `export async function hasSeenWelcome(): Promise<boolean>`
  - `export async function markWelcomeSeen(): Promise<void>`
  - Both use `readValue` and `writeValue` from `frontend/src/storage/keyValue`.
  - `<NutritionWelcome visible onClose onStart />`: `onClose` runs on skip or close, and `onStart` runs from the final CTA. Both mark the welcome as seen.

- [ ] **Step 1:** Implement `welcome.ts`. It is tiny and has no unit test, because it is a thin storage wrapper.
- [ ] **Step 2:** Build `NutritionWelcome`:
  - A full-screen `Modal`, wrapped in a `KeyboardProvider`-free `SafeAreaView`, on `colors.hero` with `AppText tone="hero"`.
  - Three steps in a horizontal `ScrollView` with `pagingEnabled`, with a dot indicator. The current dot uses `colors.accent`.
  - Each step has an Ionicons icon, a title (`AppText variant="title" tone="hero"`), and 1–2 sentences. Use the copy from spec section A.
  - Step 2 lists the three ways to log. Barcode and photo are shown only when their feature flags are on: import `features` the same way `NutritionScreen` does.
  - "Saltar" sits top-right. Final step: `AppButton variant="accent" label="Registrar mi primera comida"`, plus `Celebrate` triggered when the user reaches the last step.
  - The welcome must be reachable with a screen reader: every step is a header, and "Siguiente" and "Saltar" are buttons.
- [ ] **Step 3:** Wire first-visit behaviour (read the flag once on mount) and the header link "¿Cómo funciona?" (`AppButton variant="ghost"` or a small pressable).
- [ ] **Step 4:** Run `npm run check`, export, and scan. Then commit: `git commit -m "feat(nutrition): guided welcome for first-time users"`.

---

### Task 4: Add-food CTA, plain language, InfoTips, teaching empty states

**Files:**
- Create: `frontend/src/features/nutrition/domain/meal-time.ts`, `domain/meal-time.test.ts`
- Create: `frontend/src/features/nutrition/help.ts` (help copy map)
- Create: `frontend/src/components/ui/InfoTip.tsx`
- Create: `frontend/src/features/nutrition/components/AddFoodSheet.tsx`
- Modify:
  - `NutritionScreen.tsx`: the hero CTA "¿Qué comiste?" and the empty-day message. Move the barcode and photo tiles into the sheet; the "Plan de comidas de la semana" row stays.
  - `components/DiaryBalance.tsx`: InfoTips, and the wording "nutrientes".
  - `components/DiaryMealCard.tsx`: the empty-meal example.
  - `NutritionWelcome`'s final CTA must open `AddFoodSheet`.
  - Any user-visible "macros" or "Minuta" string under `frontend/src/features/nutrition`. Find them with `grep -rn "macros\|Minuta\|minuta" frontend/src/features/nutrition --include=*.tsx`, and change only the visible text.

**Interfaces:**
- Produces:
  - `mealForHour(hour: number): MealId`
  - `HELP: Record<'kcal' | 'protein' | 'carbs' | 'fat', { title: string; body: string }>`
  - `<InfoTip title body />`
  - `<AddFoodSheet visible meal onMealChange onClose onSearch onBarcode onPhoto />`

- [ ] **Step 1: Write the failing test** at `domain/meal-time.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { mealForHour } from './meal-time';

describe('mealForHour', () => {
  it.each([[6, 'breakfast'], [10, 'breakfast'], [11, 'lunch'], [15, 'lunch'], [16, 'snack'], [19, 'snack'], [20, 'dinner'], [23, 'dinner'], [0, 'breakfast']] as const)(
    'hour %i → %s', (hour, meal) => expect(mealForHour(hour)).toBe(meal));
});
```

- [ ] **Step 2:** Run it. Expected: FAIL.

- [ ] **Step 3: Implement it**

```ts
import type { MealId } from './food-entry';

// Comida sugerida según la hora local: la persona puede cambiarla en la hoja de agregar.
export function mealForHour(hour: number): MealId {
  if (hour >= 20) return 'dinner';
  if (hour >= 16) return 'snack';
  if (hour >= 11) return 'lunch';
  return 'breakfast';
}
```

Check that `MealId` is exported from `food-entry.ts`. If not, import it from wherever `NutritionScreen` imports it.

- [ ] **Step 4: `help.ts`**

```ts
// Explicaciones breves y sin jerga para cada número del diario.
export const HELP = {
  kcal: { title: 'Calorías (kcal)', body: 'Es la energía que te dan los alimentos. Tu meta diaria te ayuda a bajar, mantener o subir de peso.' },
  protein: { title: 'Proteína', body: 'Ayuda a construir y reparar tus músculos. Está en carnes, huevos, lácteos y legumbres.' },
  carbs: { title: 'Carbohidratos', body: 'Tu fuente principal de energía para entrenar. Está en pan, arroz, frutas y pastas.' },
  fat: { title: 'Grasas', body: 'Necesarias para tus hormonas y para absorber vitaminas. Prefiere palta, frutos secos y aceite de oliva.' },
} as const;
```

- [ ] **Step 5: `InfoTip`.** An `AppPressable` with the `information-circle-outline` icon, size 18, colour `muted`, hit area 44. It needs `accessibilityRole="button"` and `accessibilityLabel={`Qué es ${title}`}`. It opens an `AppDialog` showing `title` and `body` plus an "Entendido" button.

- [ ] **Step 6: `AddFoodSheet`.** An `AppDialog` titled "¿Qué comiste?" with:
  - A meal selector, using the existing `components/MealSelector` if its API fits; read it first.
  - Three large option rows: icon, title, and a one-line explanation:
    - "Buscar un alimento": "Escribe su nombre, por ejemplo 'arroz'."
    - "Escanear un envase": "Usa la cámara en el código de barras." Shown only when the barcode flag is on.
    - "Sacar foto al plato": "Te damos una estimación de calorías." Shown only when the photo flag is on.

  Each option calls its handler. Search calls `onSearch(meal)`, which leads to the existing `onAdd(meal)`.

- [ ] **Step 7: `NutritionScreen`.**
  - Add a hero `Card tone="hero"` near the top, containing `AppText tone="hero"` "¿Qué comiste?" and an `AppButton variant="accent" label="Agregar comida"` that opens the sheet with `mealForHour(new Date().getHours())`.
  - When `entries.length === 0`, show "Aún no registras nada hoy. Empieza por tu desayuno." above the meal cards.
  - Remove the barcode and photo tiles from the screen body, because they now live in the sheet.
- [ ] **Step 8: `DiaryBalance` and `DiaryMealCard`.**
  - `DiaryBalance`: put an InfoTip next to each nutrient label using `HELP`, and replace any visible "macros" text.
  - `DiaryMealCard`: when the meal has no entries, show `AppText variant="caption" tone="muted"` "Ej.: {example} · Toca + para agregar". The examples are breakfast "pan con palta", lunch "arroz con pollo", snack "yogur con fruta", and dinner "ensalada con huevo".
- [ ] **Step 9:** Run `npm run check`, export, and scan. Commit: `git commit -m "feat(nutrition): add-food sheet, plain-language help and teaching empty states"`.
