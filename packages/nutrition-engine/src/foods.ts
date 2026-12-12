export const FOOD_CATALOG_VERSION = 'usda-sr-fndds-recetas-cl-6';

export type Nutrients = { kcal: number; protein: number; carbs: number; fat: number };
export type FoodRole = 'protein' | 'dairy' | 'carb' | 'veg' | 'fruit' | 'fat';
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
// Etiquetas de restricción: alérgenos y grupos que una exclusión o dieta puede bloquear.
// 'lacteo' marca todo derivado de leche (incluso sin lactosa); 'lactosa' solo lo que la contiene.
export type FoodTag = 'gluten' | 'lactosa' | 'lacteo' | 'frutos-secos' | 'mani' | 'huevo' | 'pescado' | 'mariscos' | 'soya' | 'carne' | 'animal';

// Medida casera con su peso en gramos (USDA food_portion); vacía si el alimento no tiene medidas fiables.
export type FoodPortion = { label: string; grams: number };

export type CatalogFood = {
  sourceName?: string; synonyms?: readonly string[];
  category?: FoodRole | 'beverage' | 'mixed' | 'dessert';
  // Survey dishes are available in the diary, without changing automatic meal proposals.
  planningEligible?: boolean;
  id: string; name: string; per100g: Nutrients; servingGrams: number; defaultGrams: number; pairingIds: string[]; portions: FoodPortion[];
  verified: boolean; provenance: FoodProvenance;
  role: FoodRole; meals: MealSlot[]; tags: FoodTag[];
};

export type FoodProvenance =
  | { source: 'USDA FoodData Central'; fdcId: number; dataset: 'SR Legacy' | 'Foundation' | 'FNDDS'; version: string; license: 'CC0-1.0'; importedAt: string; estimated?: never }
  | { source: 'StrongerFit'; dataset: string; version: string; license: string; importedAt: string; reason: string; estimated?: never }
  | { source: 'StrongerFit'; dataset: 'Recetas chilenas'; version: string; license: 'CC0-1.0'; importedAt: string; reason: string;
      estimated: true; ingredients: readonly { foodId: string; grams: number }[]; yield: { cookedGrams: number; servings: number } };

export { foodCatalog } from './foods.generated';
