# Nutrition: first-time welcome, easier logging, and g/ml for scanned products

Date: 2026-12-04
Status: approved in brainstorming

## Goal

Some users have never used a nutrition app. When they open the Nutrition tab
(Alimentación) for the first time, it should welcome them warmly and make logging a meal
obvious. Scanned products should show their quantity in millilitres when they are drinks
and in grams when they are food.

## A. Guided welcome

- On the first visit to the Nutrition tab, a full-screen sheet opens with three swipeable
  steps. It uses the AC2 style: a hero card, the `<Logo />`, and `Celebrate` on the final
  button.
  1. "¡Bienvenido a tu alimentación!": what the diary is ("anota lo que comes y te ayudamos
     a llegar a tu meta").
  2. "Agregar es fácil": the three ways to log a meal (search, barcode, photo), each with
     an icon and a one-line example.
  3. "Tus números, sin complicaciones": calories are energy, and protein helps your
     muscles. The step ends with the CTA "Registrar mi primera comida", which opens the
     add-food sheet (B).
- "Saltar" is always visible. A "¿Cómo funciona?" link in the Nutrition header reopens
  the welcome.
- Whether the user has seen it is stored per device with `storage/keyValue`, under the
  key `nutrition.welcomeSeen`. This needs no DB change.
- Steps that only exist behind a feature flag (barcode, photo) are hidden when that flag
  is off.

## B. Prominent "Agregar comida" CTA

- A primary hero CTA at the top of the Nutrition tab, labelled "¿Qué comiste?". It opens a
  sheet (`AppDialog`) with large options, each with a one-line explanation:
  - "Buscar un alimento"
  - "Escanear un envase" (only when the barcode flag is on)
  - "Sacar foto al plato" (only when the photo flag is on)
- The sheet preselects a meal from the time of day, and the user can change it:
  - before 11:00 → breakfast
  - 11:00–15:59 → lunch
  - 16:00–19:59 → snack
  - 20:00 and later → dinner
- The per-meal "+" buttons stay as they are.

## C. Plain language and help

- Copy changes in the nutrition UI:
  - "macros" becomes "nutrientes".
  - "Minuta semanal" becomes "Plan de comidas de la semana".
  - "kcal" stays, and its InfoTip explains it.
- A new `InfoTip` component: an ⓘ button that opens a short explanation. It is placed
  next to calories, protein, carbs, and fat in `DiaryBalance`.
- All explanations live in one copy map, `nutrition/help.ts`.

## D. Empty states that teach

- Empty day: "Aún no registras nada hoy. Empieza por tu desayuno.", followed by the CTA.
- Empty meal card: an example ("Ej.: pan con palta") plus "Toca + para agregar".

## E. Grams vs millilitres for barcode products

- Open Food Facts fields added to the request: `product_quantity_unit`, `quantity`,
  `serving_size`, and `categories_tags`.
- `detectUnit(product)` returns `'ml'` when any of these holds; otherwise it returns
  `'g'`:
  - `product_quantity_unit` is `ml`, `cl`, or `l` (case-insensitive);
  - `quantity` or `serving_size` contains a number followed by `ml`, `cl`, or `l`;
  - `categories_tags` includes `en:beverages`.
- Nutrient values stay "per 100". Open Food Facts reports liquids per 100 ml.
- The product screen has a `g / ml` segmented toggle, defaulting to the detected unit.
  Limits are 1–2000 for both units.
- `FoodEntry` items gain `unit: 'g' | 'ml'`. Existing entries and catalogue foods
  are `'g'`.
- The diary shows "250 ml" or "30 g".
- DB: migration `food_logs.unit text not null default 'g' check (unit in ('g', 'ml'))`.
  - It comes with a pgTAP assertion in `30_nutrition_progress.test.sql`.
  - It also requires regenerated contract types.
  - RLS is unchanged, because this adds a column, not a table.

## Testing

- Unit tests:
  - `detectUnit`, using realistic Open Food Facts payloads (a drink, a yogurt, a solid,
    and missing data);
  - the barcode reducer's unit toggle;
  - the mapper round trip of `unit`;
  - `mealForHour`.
- Verification:
  - `npm run check`
  - `npm run db:test`
  - `npm run test:integration`
  - `cd frontend && npm run export`, then `npm run scan:bundle`
