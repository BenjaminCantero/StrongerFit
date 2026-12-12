import type { DayTargets, DayType } from './index';
import { foodCatalog, FOOD_CATALOG_VERSION, type CatalogFood, type FoodRole, type FoodTag, type MealSlot, type Nutrients } from './foods';

// Minuta semanal por combinación de alimentos (RF-12, SRS 10.2). Determinista: los mismos
// datos producen la misma minuta. Las recetas completas quedan para una versión posterior.
// Todos los valores numéricos de este archivo son referencia inicial provisional, sujeta a
// revisión profesional antes del lanzamiento público, igual que el motor de metas.
export const MEAL_PLAN_RULE_VERSION = 'minuta-0.2';
// Versiones anteriores que readMealPlan sabe abrir.
export const LEGACY_MEAL_PLAN_RULE_VERSIONS = ['minuta-0.1'] as const;
export const DEFAULT_TOLERANCE = 0.1;
// Tolerancia de proteína diaria frente a la meta (±10 %, igual que la energía).
export const PROTEIN_TOLERANCE = 0.1;
// Límites de porción frente a la porción habitual y redondeo en gramos.
export const portionLimits = { min: 0.5, max: 2.5, step: 5 } as const;
// Veces que un mismo alimento puede aparecer en la semana antes de buscar otro (variedad).
// Aplica también a los preferidos: con un solo favorito, aparece en días alternos.
export const MAX_WEEKLY_REPEATS = 4;

// Comidas de la minuta. Las colaciones usan los alimentos que el catálogo marca para la once.
export type PlanSlot = MealSlot | 'morning-snack' | 'evening-snack';
export type MealsPerDay = 3 | 4 | 5 | 6;
export const MEALS_PER_DAY: MealsPerDay[] = [3, 4, 5, 6];
export const DEFAULT_MEALS_PER_DAY: MealsPerDay = 4;
export const catalogSlot: Record<PlanSlot, MealSlot> = {
  breakfast: 'breakfast', 'morning-snack': 'snack', lunch: 'lunch', snack: 'snack', dinner: 'dinner', 'evening-snack': 'snack',
};
// Reparto de energía y proteína por comida según cuántas veces come la persona (BR-09).
// Cada columna suma 1. La proteína se reparte más pareja entre las comidas principales y
// menos en colaciones. Valores provisionales, a la espera de revisión profesional.
export type MealShare = { meal: PlanSlot; kcal: number; protein: number };
export const mealLayouts: Record<MealsPerDay, MealShare[]> = {
  3: [{ meal: 'breakfast', kcal: 0.3, protein: 0.25 }, { meal: 'lunch', kcal: 0.4, protein: 0.4 }, { meal: 'dinner', kcal: 0.3, protein: 0.35 }],
  4: [{ meal: 'breakfast', kcal: 0.25, protein: 0.2 }, { meal: 'lunch', kcal: 0.35, protein: 0.35 }, { meal: 'snack', kcal: 0.12, protein: 0.1 },
    { meal: 'dinner', kcal: 0.28, protein: 0.35 }],
  5: [{ meal: 'breakfast', kcal: 0.22, protein: 0.2 }, { meal: 'morning-snack', kcal: 0.1, protein: 0.05 }, { meal: 'lunch', kcal: 0.3, protein: 0.33 },
    { meal: 'snack', kcal: 0.12, protein: 0.1 }, { meal: 'dinner', kcal: 0.26, protein: 0.32 }],
  6: [{ meal: 'breakfast', kcal: 0.2, protein: 0.18 }, { meal: 'morning-snack', kcal: 0.1, protein: 0.05 }, { meal: 'lunch', kcal: 0.27, protein: 0.3 },
    { meal: 'snack', kcal: 0.12, protein: 0.1 }, { meal: 'dinner', kcal: 0.23, protein: 0.27 }, { meal: 'evening-snack', kcal: 0.08, protein: 0.1 }],
};
// Compatibilidad: las cuatro comidas de minuta-0.1 y su reparto.
export const mealSlots: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
export const mealShares = Object.fromEntries(mealLayouts[4].map(({ meal, kcal }) => [meal, kcal])) as Record<MealSlot, number>;
export const proteinShares = Object.fromEntries(mealLayouts[4].map(({ meal, protein }) => [meal, protein])) as Record<MealSlot, number>;

const templates: Record<PlanSlot, FoodRole[]> = {
  breakfast: ['carb', 'dairy', 'fruit'],
  'morning-snack': ['fruit', 'fat'],
  lunch: ['protein', 'carb', 'veg', 'fat'],
  snack: ['dairy', 'fruit'],
  dinner: ['protein', 'veg', 'carb', 'fat'],
  'evening-snack': ['dairy'],
};
// Si una dieta deja un rol sin opciones se intenta el siguiente; nunca se ignora una exclusión.
const fallbacks: Partial<Record<FoodRole, FoodRole[]>> = { dairy: ['protein', 'fat'] };
// Las comidas con más margen de porción se calculan al final y absorben lo que falte o sobre.
const portionOrder: PlanSlot[] = ['breakfast', 'morning-snack', 'snack', 'evening-snack', 'lunch', 'dinner'];
// Punto de partida de la rotación de cada comida, como fracción de la lista.
const rotationOffset: Partial<Record<PlanSlot, number>> = { dinner: 1 / 2, 'evening-snack': 1 / 2, 'morning-snack': 1 / 3 };

// Preferencias blandas de la persona. Los preferidos se usan antes que el resto de su rol; los
// que no le gustan solo si no queda otra opción compatible. Nunca pasan por sobre una exclusión.
export type MealPreferences = { mealsPerDay: MealsPerDay; preferred: string[]; disliked: string[] };

export type Restrictions = { tags: FoodTag[]; names: string[]; unmatched: string[]; diet: 'vegan' | 'vegetarian' | null };
export type PlanItem = { foodId: string; name: string; role: FoodRole; grams: number; nutrients: Nutrients };
export type PlannedMeal = { meal: PlanSlot; targetKcal: number; targetProtein: number; items: PlanItem[]; nutrients: Nutrients };
// deviation: energía frente a la meta del día; proteinDeviation: proteína frente a la meta del día.
// type: entrenamiento o descanso cuando la persona activó metas por tipo de día; si no, null.
export type PlannedDay = { index: number; type: DayType | null; targets: Nutrients; meals: PlannedMeal[]; totals: Nutrients; deviation: number; proteinDeviation: number };
export type MealPlan = {
  ruleVersion: string; catalogVersion: string; targets: Nutrients; tolerance: number; proteinTolerance: number;
  restrictions: Restrictions; preferences: MealPreferences;
  // Diferencia aplicada entre días de entrenamiento y descanso; null si la opción está desactivada.
  dayTypes: Omit<DayTargets, 'days'> | null;
  days: PlannedDay[];
};
export type MealPlanInput = {
  targets: Nutrients; exclusions: string[]; dietFocus: string; preferences?: Partial<MealPreferences>; tolerance?: number; foods?: CatalogFood[];
  // Metas por tipo de día (dayTargets del motor de metas). targets sigue siendo el promedio semanal.
  dayTargets?: DayTargets | null;
};
export type MealPlanResult = { ok: true; plan: MealPlan } | { ok: false; blocked: { meal: PlanSlot; role: FoodRole }[]; restrictions: Restrictions };

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const synonyms: [RegExp, FoodTag[]][] = [
  [/gluten|trigo|celiac|celiaq/, ['gluten']], [/lactosa/, ['lactosa']], [/lacteo|leche/, ['lactosa', 'lacteo']],
  [/frutos? secos?|nuez|nueces|almendra/, ['frutos-secos']], [/\bmani\b|cacahuate/, ['mani']], [/huevo/, ['huevo']],
  [/pescado/, ['pescado']], [/marisco|camaron/, ['mariscos']], [/soya|soja/, ['soya']],
];

// Exclusiones en texto libre: se reconocen alérgenos conocidos o, si no, nombres de alimentos.
export function resolveRestrictions(exclusions: string[], dietFocus: string, foods = foodCatalog): Restrictions {
  const tags = new Set<FoodTag>();
  const names: string[] = [];
  const unmatched: string[] = [];
  for (const exclusion of exclusions) {
    const text = normalize(exclusion);
    if (!text) continue;
    const found = synonyms.filter(([pattern]) => pattern.test(text)).flatMap(([, value]) => value);
    if (found.length) found.forEach((tag) => tags.add(tag));
    else if (foods.some((food) => normalize(food.name).includes(text))) names.push(text);
    else unmatched.push(exclusion.trim());
  }
  const focus = normalize(dietFocus);
  const diet = /vegan/.test(focus) ? 'vegan' : /vegetarian/.test(focus) ? 'vegetarian' : null;
  if (diet === 'vegan') tags.add('animal');
  if (diet) (['carne', 'pescado', 'mariscos'] as const).forEach((tag) => tags.add(tag));
  return { tags: [...tags], names, unmatched, diet };
}

export const isAllowed = (food: CatalogFood, restrictions: Restrictions) =>
  food.verified === true && food.planningEligible !== false && !food.tags.some((tag) => restrictions.tags.includes(tag)) && !restrictions.names.some((name) => normalize(food.name).includes(name));

const round1 = (value: number) => Math.round(value * 10) / 10;
const round5 = (grams: number) => Math.max(portionLimits.step, Math.round(grams / portionLimits.step) * portionLimits.step);
const limitGrams = (food: CatalogFood, grams: number) =>
  Math.min(food.servingGrams * portionLimits.max, Math.max(food.servingGrams * portionLimits.min, grams));
const clampGrams = (food: CatalogFood, grams: number) => round5(limitGrams(food, grams));

export function nutrientsFor(food: CatalogFood, grams: number): Nutrients {
  const ratio = grams / 100;
  return { kcal: round1(food.per100g.kcal * ratio), protein: round1(food.per100g.protein * ratio),
    carbs: round1(food.per100g.carbs * ratio), fat: round1(food.per100g.fat * ratio) };
}

export function addNutrients(list: Nutrients[]): Nutrients {
  return list.reduce((total, item) => ({ kcal: round1(total.kcal + item.kcal), protein: round1(total.protein + item.protein),
    carbs: round1(total.carbs + item.carbs), fat: round1(total.fat + item.fat) }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

const item = (food: CatalogFood, grams: number): PlanItem => ({ foodId: food.id, name: food.name, role: food.role, grams, nutrients: nutrientsFor(food, grams) });

// Preferencias canónicas: IDs del catálogo, sin duplicados y en orden estable. Un alimento
// marcado en ambas listas cuenta como «no me gusta». Los preferidos no verificados se
// descartan porque la generación automática nunca los usa.
export function normalizePreferences(input: Partial<MealPreferences> = {}, foods = foodCatalog): MealPreferences {
  const known = new Map(foods.map((food) => [food.id, food]));
  const ids = (list: string[] | undefined, keep: (food: CatalogFood) => boolean) =>
    [...new Set(list ?? [])].filter((id) => { const food = known.get(id); return !!food && keep(food); }).sort();
  const disliked = ids(input.disliked, () => true);
  const preferred = ids(input.preferred, (food) => food.verified && food.planningEligible !== false && !disliked.includes(food.id));
  const mealsPerDay = MEALS_PER_DAY.includes(input.mealsPerDay as MealsPerDay) ? input.mealsPerDay as MealsPerDay : DEFAULT_MEALS_PER_DAY;
  return { mealsPerDay, preferred, disliked };
}

// Alimentos compatibles para un casillero. Si todos los del rol son de los que no le gustan,
// se prueba el rol de respaldo antes de recurrir a ellos.
function candidates(foods: CatalogFood[], restrictions: Restrictions, meal: PlanSlot, role: FoodRole, disliked: string[]) {
  const lists = [role, ...(fallbacks[role] ?? [])]
    .map((option) => foods.filter((food) => food.role === option && food.meals.includes(catalogSlot[meal]) && isAllowed(food, restrictions)))
    .filter((list) => list.length);
  return lists.find((list) => list.some((food) => !disliked.includes(food.id))) ?? lists[0] ?? [];
}

const isProteinRole = (role: FoodRole) => role === 'protein' || role === 'dairy';
const per = (food: CatalogFood, grams: number, key: keyof Nutrients) => food.per100g[key] * grams / 100;

// Porciones (BR-09). Las verduras quedan en su porción habitual. Los alimentos proteicos y
// lácteos se fijan para acercarse a la proteína de la comida, sin dejar a carbohidratos y
// grasas bajo su porción mínima; luego carbohidratos, grasas y frutas completan la energía.
// Ninguna porción sale de los límites: si no alcanza, la diferencia queda a la vista.
function portion(foods: CatalogFood[], targetKcal: number, targetProtein: number): PlanItem[] {
  const grams = new Map(foods.map((food) => [food, food.servingGrams]));
  const veg = foods.filter((food) => food.role === 'veg');
  const proteins = foods.filter((food) => isProteinRole(food.role));
  const energy = foods.filter((food) => food.role !== 'veg' && !isProteinRole(food.role));
  const sum = (list: CatalogFood[], key: keyof Nutrients, at = (food: CatalogFood) => grams.get(food)!) =>
    list.reduce((total, food) => total + per(food, at(food), key), 0);
  const vegKcal = sum(veg, 'kcal');
  const minEnergyKcal = sum(energy, 'kcal', (food) => food.servingGrams * portionLimits.min);
  const scale = (list: CatalogFood[], factor: number) => list.forEach((food) => grams.set(food, limitGrams(food, food.servingGrams * factor)));
  // Los carbohidratos también aportan proteína; tres pasadas bastan para estabilizar el reparto.
  for (let pass = 0; pass < 3; pass++) {
    const baseProtein = sum(proteins, 'protein', (food) => food.servingGrams);
    if (baseProtein > 0) {
      const needed = Math.max(0, targetProtein - sum([...veg, ...energy], 'protein'));
      const budget = Math.max(0, targetKcal - vegKcal - minEnergyKcal);
      const baseKcal = sum(proteins, 'kcal', (food) => food.servingGrams);
      // La energía tiene prioridad sobre la proteína: el factor no puede exceder el presupuesto.
      scale(proteins, Math.min(needed / baseProtein, baseKcal > 0 ? budget / baseKcal : Infinity));
    }
    const baseEnergy = sum(energy, 'kcal', (food) => food.servingGrams);
    if (baseEnergy > 0) scale(energy, Math.max(0, targetKcal - vegKcal - sum(proteins, 'kcal')) / baseEnergy);
  }
  // Si carbohidratos y grasas llegaron a su máximo y aún falta energía, los proteicos pueden
  // crecer hasta el borde superior de la tolerancia de proteína, nunca más allá.
  const missingKcal = targetKcal - vegKcal - sum(energy, 'kcal') - sum(proteins, 'kcal');
  const proteinKcal = sum(proteins, 'kcal');
  if (missingKcal > 0 && proteinKcal > 0) {
    const room = targetProtein * (1 + PROTEIN_TOLERANCE) - sum(foods, 'protein');
    const current = sum(proteins, 'protein');
    const growth = Math.min(missingKcal / proteinKcal, current > 0 ? Math.max(0, room) / current : 0);
    proteins.forEach((food) => grams.set(food, limitGrams(food, grams.get(food)! * (1 + growth))));
  }
  return foods.map((food) => item(food, food.role === 'veg' ? food.servingGrams : round5(grams.get(food)!)));
}

const ratio = (actual: number, target: number) => target > 0 ? (actual - target) / target : 0;

export function buildDay(index: number, type: DayType | null, meals: PlannedMeal[], targets: Nutrients): PlannedDay {
  const totals = addNutrients(meals.map((meal) => meal.nutrients));
  return { index, type, targets, meals, totals, deviation: ratio(totals.kcal, targets.kcal), proteinDeviation: ratio(totals.protein, targets.protein) };
}

type Options = Map<PlanSlot, Map<FoodRole, CatalogFood[]>>;

// Orden de rotación: cada día y cada casillero parte en un punto distinto de la lista. La cena
// parte desde la mitad para no repetir la proteína del almuerzo.
function rotation(list: CatalogFood[], day: number, meal: PlanSlot, slot: number) {
  const start = day + slot + Math.ceil(list.length * (rotationOffset[meal] ?? 0));
  return (food: CatalogFood) => (list.indexOf(food) - start % list.length + list.length) % list.length;
}

// Clave lexicográfica: menor es mejor.
const compareKeys = (a: number[], b: number[]) => {
  for (let index = 0; index < a.length; index++) if (a[index] !== b[index]) return a[index]! - b[index]!;
  return 0;
};

// Estado de la semana para la variedad: veces que se usó cada alimento y qué se usó ayer y hoy.
type WeekState = { counts: Map<string, number>; yesterday: Set<string>; today: Set<string>; preferences: MealPreferences };

// Elige los alimentos de una comida y fija sus porciones. Primero las verduras, luego los
// proteicos y al final carbohidratos, frutas y grasas. Para cada casillero se ordenan los
// candidatos compatibles por, en este orden:
//   1. que le guste (los que no le gustan solo si no hay otro),
//   2. no repetirlo en el mismo día,
//   3. que la comida llegue a su meta con él (proteína para los proteicos, energía para el resto),
//   4. no superar el tope semanal de repeticiones,
//   5. no repetirlo del día anterior,
//   6. que sea preferido (y no haya llegado al tope),
//   7. la rotación por día.
// El tope gana a la preferencia y a la rotación; solo cede cuando ningún otro alimento
// compatible permite que la comida llegue a su meta. Nunca se consideran alimentos fuera de
// las restricciones.
const ADEQUACY_MARGIN = DEFAULT_TOLERANCE / 2;
const roleStage = (role: FoodRole) => role === 'veg' ? 0 : isProteinRole(role) ? 1 : 2;

function planMeal(meal: PlanSlot, day: number, options: Options, state: WeekState, targetKcal: number, targetProtein: number) {
  const roles = templates[meal];
  const { preferred, disliked } = state.preferences;
  const chosen: (CatalogFood | undefined)[] = roles.map(() => undefined);
  const lists = roles.map((role) => options.get(meal)!.get(role)!);
  const order = roles.map((_, slot) => slot).sort((a, b) => roleStage(lists[a]![0]!.role) - roleStage(lists[b]![0]!.role) || a - b);
  const capped = (food: CatalogFood) => (state.counts.get(food.id) ?? 0) >= MAX_WEEKLY_REPEATS;
  const placeholder = (slot: number) => {
    const rank = rotation(lists[slot]!, day, meal, slot);
    return [...lists[slot]!].sort((a, b) => rank(a) - rank(b))[0]!;
  };
  for (const slot of order) {
    const list = lists[slot]!;
    const rank = rotation(list, day, meal, slot);
    const stage = roleStage(list[0]!.role);
    const shortfall = (food: CatalogFood) => {
      if (stage === 0) return 0;
      // Los casilleros aún sin elegir se ocupan con el primero de su rotación para reservar su energía.
      const trial = chosen.map((value, position) => position === slot ? food : value ?? placeholder(position));
      const reached = addNutrients(portion(trial, targetKcal, targetProtein).map((entry) => entry.nutrients));
      // Los que llegan empatan; entre los que no, se agrupan por tramos de lo que falta.
      return stage === 1 ? Math.ceil(Math.max(0, targetProtein * (1 - ADEQUACY_MARGIN) - reached.protein) / 5)
        : Math.ceil(Math.max(0, targetKcal * (1 - ADEQUACY_MARGIN) - reached.kcal) / 25);
    };
    chosen[slot] = list.filter((food) => !chosen.includes(food))
      .map((food) => ({ food, key: [
        disliked.includes(food.id) ? 1 : 0,
        state.today.has(food.id) ? 1 : 0,
        shortfall(food),
        capped(food) ? 1 : 0,
        state.yesterday.has(food.id) ? 1 : 0,
        preferred.includes(food.id) && !capped(food) ? 0 : 1,
        rank(food),
      ] }))
      .sort((a, b) => compareKeys(a.key, b.key))[0]?.food;
  }
  const foods = chosen.filter((value): value is CatalogFood => !!value);
  for (const food of foods) {
    state.today.add(food.id);
    state.counts.set(food.id, (state.counts.get(food.id) ?? 0) + 1);
  }
  return portion(foods, targetKcal, targetProtein);
}

// Reparte la meta del día. Cada comida recibe su parte de lo que queda, de modo que lo que
// una comida no alcanza (por límites de porción) lo completan las siguientes.
function planDay(index: number, type: DayType | null, targets: Nutrients, options: Options, state: WeekState): PlannedDay {
  const layout = mealLayouts[state.preferences.mealsPerDay];
  const share = (meal: PlanSlot) => layout.find((entry) => entry.meal === meal)!;
  const order = portionOrder.filter((meal) => layout.some((entry) => entry.meal === meal));
  const planned = new Map<PlanSlot, PlannedMeal>();
  let kcalLeft = targets.kcal;
  let proteinLeft = targets.protein;
  order.forEach((meal, position) => {
    const rest = order.slice(position);
    const kcalShare = share(meal).kcal / rest.reduce((total, slot) => total + share(slot).kcal, 0);
    const proteinShare = share(meal).protein / rest.reduce((total, slot) => total + share(slot).protein, 0);
    const items = planMeal(meal, index, options, state, kcalLeft * kcalShare, proteinLeft * proteinShare);
    const nutrients = addNutrients(items.map((entry) => entry.nutrients));
    kcalLeft -= nutrients.kcal;
    proteinLeft -= nutrients.protein;
    planned.set(meal, { meal, targetKcal: Math.round(targets.kcal * share(meal).kcal), targetProtein: Math.round(targets.protein * share(meal).protein),
      items, nutrients });
  });
  state.yesterday = state.today;
  state.today = new Set();
  return buildDay(index, type, layout.map(({ meal }) => planned.get(meal)!), targets);
}

export function generateMealPlan({ targets, exclusions, dietFocus, preferences: requested, tolerance = DEFAULT_TOLERANCE, foods = foodCatalog,
  dayTargets = null }: MealPlanInput): MealPlanResult {
  const restrictions = resolveRestrictions(exclusions, dietFocus, foods);
  const preferences = normalizePreferences(requested, foods);
  const meals = mealLayouts[preferences.mealsPerDay].map(({ meal }) => meal);
  const options: Options = new Map(meals.map((meal) =>
    [meal, new Map(templates[meal].map((role) => [role, candidates(foods, restrictions, meal, role, preferences.disliked)]))]));
  const blocked = meals.flatMap((meal) => templates[meal].filter((role) => !options.get(meal)!.get(role)!.length).map((role) => ({ meal, role })));
  if (blocked.length) return { ok: false, blocked, restrictions };
  const state: WeekState = { counts: new Map(), yesterday: new Set(), today: new Set(), preferences };
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = dayTargets?.days[index];
    return planDay(index, day?.type ?? null, day?.targets ?? targets, options, state);
  });
  const dayTypes = dayTargets && { requestedGap: dayTargets.requestedGap, gap: dayTargets.gap, reduced: dayTargets.reduced };
  return { ok: true, plan: { ruleVersion: MEAL_PLAN_RULE_VERSION, catalogVersion: FOOD_CATALOG_VERSION, targets, tolerance,
    proteinTolerance: PROTEIN_TOLERANCE, restrictions, preferences, dayTypes, days } };
}

// Intercambio (RF-13): mismo rol y comida, respetando restricciones. Los alimentos proteicos
// conservan la proteína del original; el resto, la energía. Las porciones respetan los límites.
// Los que no le gustan se ofrecen solo si no hay otra alternativa; los preferidos van primero.
export type SwapOption = { item: PlanItem; diff: Nutrients; preferred: boolean; disliked: boolean };
const SWAP_OPTIONS = 6;

export function swapOptions(plan: MealPlan, day: number, meal: PlanSlot, index: number, foods = foodCatalog): SwapOption[] {
  const planned = plan.days[day]?.meals.find((entry) => entry.meal === meal);
  const current = planned?.items[index];
  if (!planned || !current) return [];
  const used = planned.items.map((entry) => entry.foodId);
  const { preferred, disliked } = plan.preferences;
  const key: keyof Nutrients = isProteinRole(current.role) && current.nutrients.protein > 0 ? 'protein' : 'kcal';
  const all = foods.filter((food) => food.role === current.role && food.meals.includes(catalogSlot[meal]) && !used.includes(food.id) && isAllowed(food, plan.restrictions))
    .map((food) => {
      const swapped = item(food, food.per100g[key] > 0 ? clampGrams(food, current.nutrients[key] / food.per100g[key] * 100) : food.servingGrams);
      const diff = { kcal: round1(swapped.nutrients.kcal - current.nutrients.kcal), protein: round1(swapped.nutrients.protein - current.nutrients.protein),
        carbs: round1(swapped.nutrients.carbs - current.nutrients.carbs), fat: round1(swapped.nutrients.fat - current.nutrients.fat) };
      return { item: swapped, diff, preferred: preferred.includes(food.id), disliked: disliked.includes(food.id) };
    })
    .sort((a, b) => Math.abs(a.diff.kcal) + Math.abs(a.diff.protein) * 4 - (Math.abs(b.diff.kcal) + Math.abs(b.diff.protein) * 4));
  const liked = all.filter((option) => !option.disliked);
  const pool = liked.length ? liked : all;
  const favorites = pool.filter((option) => option.preferred).slice(0, 2);
  return [...favorites, ...pool.filter((option) => !favorites.includes(option))].slice(0, SWAP_OPTIONS);
}

export function applySwap(plan: MealPlan, day: number, meal: PlanSlot, index: number, replacement: PlanItem): MealPlan {
  const target = plan.days[day];
  if (!target) return plan;
  const meals = target.meals.map((entry) => {
    if (entry.meal !== meal || !entry.items[index]) return entry;
    const items = entry.items.map((current, position) => position === index ? replacement : current);
    return { ...entry, items, nutrients: addNutrients(items.map((value) => value.nutrients)) };
  });
  return { ...plan, days: plan.days.map((value) => value.index === day ? buildDay(day, target.type, meals, target.targets) : value) };
}

export const withinTolerance = (plan: MealPlan, day: PlannedDay) => Math.abs(day.deviation) <= plan.tolerance;
export const proteinWithinTolerance = (plan: MealPlan, day: PlannedDay) => Math.abs(day.proteinDeviation) <= plan.proteinTolerance;
// Gramos de proteína que faltan para entrar en la tolerancia del día; 0 si no falta.
export const proteinShortfall = (day: PlannedDay) => Math.max(0, round1(day.targets.protein - day.totals.protein));

// Avisos de la minuta, calculados desde su contenido para que sigan siendo ciertos tras un intercambio.
export type PlanNotice =
  | { kind: 'protein-short'; day: number; missing: number }
  | { kind: 'disliked-used'; foodId: string; name: string; meals: { day: number; meal: PlanSlot }[] }
  | { kind: 'preferred-excluded'; foodId: string; name: string }
  | { kind: 'day-gap-reduced'; gap: number; requestedGap: number };

export function planNotices(plan: MealPlan, foods = foodCatalog): PlanNotice[] {
  const notices: PlanNotice[] = [];
  if (plan.dayTypes?.reduced) notices.push({ kind: 'day-gap-reduced', gap: plan.dayTypes.gap, requestedGap: plan.dayTypes.requestedGap });
  for (const day of plan.days) {
    if (day.proteinDeviation < -plan.proteinTolerance) notices.push({ kind: 'protein-short', day: day.index, missing: proteinShortfall(day) });
  }
  const disliked = new Map<string, { name: string; meals: { day: number; meal: PlanSlot }[] }>();
  for (const day of plan.days) for (const meal of day.meals) for (const entry of meal.items) {
    if (!plan.preferences.disliked.includes(entry.foodId)) continue;
    const found = disliked.get(entry.foodId) ?? { name: entry.name, meals: [] };
    found.meals.push({ day: day.index, meal: meal.meal });
    disliked.set(entry.foodId, found);
  }
  for (const [foodId, { name, meals }] of disliked) notices.push({ kind: 'disliked-used', foodId, name, meals });
  for (const foodId of plan.preferences.preferred) {
    const food = foods.find((value) => value.id === foodId);
    if (food && !isAllowed(food, plan.restrictions)) notices.push({ kind: 'preferred-excluded', foodId, name: food.name });
  }
  return notices;
}

// Minutas guardadas con reglas anteriores (minuta-0.1): no tenían meta por día, proteína por
// comida, desviación de proteína, preferencias ni tipo de día. Se completan sin recalcular porciones ni
// alimentos, para que se abran, se intercambien y se registren igual que antes. La versión de
// reglas se conserva.
type LegacyPlannedDay = Omit<PlannedDay, 'targets' | 'proteinDeviation' | 'type'> & Partial<Pick<PlannedDay, 'targets' | 'proteinDeviation' | 'type'>>;
type LegacyPlannedMeal = Omit<PlannedMeal, 'targetProtein'> & Partial<Pick<PlannedMeal, 'targetProtein'>>;
export type StoredMealPlan = Omit<MealPlan, 'days' | 'proteinTolerance' | 'preferences' | 'dayTypes'> & Partial<Pick<MealPlan, 'proteinTolerance' | 'preferences' | 'dayTypes'>> & {
  days: (Omit<LegacyPlannedDay, 'meals'> & { meals: LegacyPlannedMeal[] })[];
};

export function readMealPlan<Plan extends StoredMealPlan>(stored: Plan): Omit<Plan, keyof MealPlan> & MealPlan {
  const { targets } = stored;
  const mealsPerDay = MEALS_PER_DAY.find((count) => count === stored.days[0]?.meals.length) ?? DEFAULT_MEALS_PER_DAY;
  const layout = mealLayouts[mealsPerDay];
  return {
    ...stored,
    proteinTolerance: stored.proteinTolerance ?? PROTEIN_TOLERANCE,
    preferences: stored.preferences ?? { mealsPerDay, preferred: [], disliked: [] },
    dayTypes: stored.dayTypes ?? null,
    days: stored.days.map((day) => {
      const dayTargets = day.targets ?? targets;
      const meals = day.meals.map((meal) => ({ ...meal,
        targetProtein: meal.targetProtein ?? Math.round(dayTargets.protein * (layout.find((entry) => entry.meal === meal.meal)?.protein ?? 0)) }));
      return { ...buildDay(day.index, day.type ?? null, meals, dayTargets), totals: day.totals, deviation: day.deviation,
        proteinDeviation: day.proteinDeviation ?? ratio(day.totals.protein, dayTargets.protein) };
    }),
  };
}
