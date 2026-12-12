import Ionicons from '@expo/vector-icons/Ionicons';
import { useDeferredValue, useMemo, useState, type ComponentProps } from 'react';
import { Image, Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton } from '../../../components/ui/AppButton';
import type { SavedFood } from '../domain/saved-food';
import { AppPressable } from '../../../components/ui/AppPressable';
import { AppText } from '../../../components/ui/AppText';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { foodImages } from '../data/food-images';
import { foodCategories, foodCategory, foodsInCategory, frequentFoods, initialFoodChoices, nutrientsForGrams, resultCountLabel, searchFoods, type Food, type FoodCategory, type FoodEntry, type MealId } from '../domain/food-entry';
import { formatGrams, formatKcal, mealLabels } from '../presentation';
import { MealSelector } from './MealSelector';

const icons: Record<FoodCategory, ComponentProps<typeof Ionicons>['name']> = {
  protein: 'restaurant-outline', dairy: 'water-outline', carb: 'fast-food-outline', veg: 'leaf-outline', fruit: 'nutrition-outline', fat: 'ellipse-outline', other: 'basket-outline',
  beverage: 'cafe-outline', mixed: 'restaurant-outline', dessert: 'ice-cream-outline',
};

function HighlightedName({ name, query }: { name: string; query: string }) {
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const term = plain(query.trim());
  const index = term ? plain(name).indexOf(term) : -1;
  if (index < 0) return <AppText variant="strong">{name}</AppText>;
  return <AppText variant="strong">{name.slice(0, index)}<Text style={styles.highlight}>{name.slice(index, index + term.length)}</Text>{name.slice(index + term.length)}</AppText>;
}

function FoodRow({ food, query, onSelect, onQuickAdd }: { food: Food; query: string; onSelect: (id: string) => void; onQuickAdd: (food: Food) => void }) {
  const portion = food.portions?.find((item) => item.grams === food.defaultGrams);
  const estimated = food.provenance?.estimated === true;
  const detail = `${formatKcal(nutrientsForGrams(food, food.defaultGrams).kcal)} kcal · ${portion ? `${portion.label} (${formatGrams(food.defaultGrams)} g)` : `1 porción ${formatGrams(food.defaultGrams)} g`}${estimated ? ' · Estimado' : ''}`;
  return <View style={styles.row}>
    <AppPressable accessibilityRole="button" accessibilityLabel={`Seleccionar ${food.name}, ${detail}`} onPress={() => { onSelect(food.id); Keyboard.dismiss(); }} style={styles.rowMain}>
      <View style={styles.thumbnail}><Ionicons name={icons[foodCategory(food)]} size={23} color={colors.brand} />{foodImages[food.id] && <Image source={foodImages[food.id]} style={styles.photo} />}</View>
      <View style={styles.description}><HighlightedName name={food.name} query={query} /><AppText variant="caption" tone="muted">{detail}</AppText>{estimated && <AppText variant="caption" tone="muted">Receta StrongerFit · calculada con ingredientes</AppText>}</View>
    </AppPressable>
    <AppPressable accessibilityRole="button" accessibilityLabel={`Agregar ${food.name}`} onPress={() => { Keyboard.dismiss(); onQuickAdd(food); }} style={styles.add}><Ionicons name="add" size={24} color={colors.brand} /></AppPressable>
  </View>;
}

type Props = { foods: readonly Food[]; entries: readonly { date: string; items: FoodEntry['items'] }[]; meal: MealId; onMeal: (meal: MealId) => void; onSelect: (id: string) => void; onQuickAdd: (food: Food) => void; onBuilder?: () => void; savedFoods: readonly SavedFood[]; onSavedAdd: (meal: SavedFood) => void; onSavedEdit: (meal: SavedFood) => void; onSavedDelete: (meal: SavedFood) => void };
export function FoodSearch({ foods, entries, meal, onMeal, onSelect, onQuickAdd, onBuilder, savedFoods, onSavedAdd, onSavedEdit, onSavedDelete }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | null>(null);
  const [changingMeal, setChangingMeal] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const searching = query.trim().length > 0;
  const choices = useMemo(() => initialFoodChoices(foods, entries), [foods, entries]);
  const frequent = useMemo(() => frequentFoods(foods, entries, 8, choices.label === 'Recientes' ? choices.foods.map((food) => food.id) : []), [foods, entries, choices]);
  const categories = useMemo(() => foodCategories.filter((item) => foods.some((food) => foodCategory(food) === item.id)), [foods]);
  const results = useMemo(() => searching ? searchFoods(foods, deferredQuery, 30) : category ? foodsInCategory(foods, category).slice(0, 30) : [], [foods, deferredQuery, searching, category]);
  const rows = (items: readonly Food[], match = '') => items.map((food) => <FoodRow key={food.id} food={food} query={match} onSelect={onSelect} onQuickAdd={onQuickAdd} />);
  return <View style={styles.container}>
    <View style={styles.mealBox}>
      <AppPressable accessibilityRole="button" accessibilityLabel={`Agregando a ${mealLabels[meal]}. Cambiar comida`} accessibilityState={{ expanded: changingMeal }} onPress={() => setChangingMeal(!changingMeal)} style={styles.mealHeader}>
        <Ionicons name="restaurant-outline" size={19} color={colors.brand} /><AppText style={styles.mealText}>Agregando a: <Text style={styles.mealName}>{mealLabels[meal]}</Text></AppText><AppText variant="label" tone="brand">Cambiar</AppText>
      </AppPressable>
      {changingMeal && <MealSelector selected={meal} onSelect={(value) => { onMeal(value); setChangingMeal(false); }} />}
    </View>
    <View style={styles.search}><Ionicons name="search-outline" size={21} color={colors.brand} /><TextInput accessibilityLabel="Buscar alimento" placeholder="Buscar alimento…" value={query} selectTextOnFocus autoCorrect={false} onChangeText={setQuery} style={styles.input} placeholderTextColor={colors.muted} selectionColor={colors.brandSoft} cursorColor={colors.brand} />
      {!!query && <AppPressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => setQuery('')} style={styles.clear}><Ionicons name="close" size={20} color={colors.muted} /></AppPressable>}
    </View>
    {!searching && !category && <>{onBuilder && <AppButton label="Armar mi comida" icon="add-circle-outline" variant="secondary" onPress={onBuilder} />}
      {!!savedFoods.length && <View style={styles.section}><AppText variant="heading" accessibilityRole="header">Mis comidas</AppText>
        {savedFoods.map((saved) => <View key={saved.id} style={styles.card}><AppText variant="strong">{saved.name}</AppText><AppText tone="muted">{saved.items.length} alimentos</AppText>
          <View style={styles.chips}><AppButton label={`Agregar ${saved.name}`} icon="add" onPress={() => onSavedAdd(saved)} />
            <AppButton label="Editar" variant="secondary" onPress={() => onSavedEdit(saved)} /><AppButton label="Eliminar" variant="danger" onPress={() => onSavedDelete(saved)} /></View></View>)}
      </View>}</>}
    {!searching && <View style={styles.section}><AppText variant="heading" accessibilityRole="header">Explorar por categoría</AppText><View style={styles.chips}>{categories.map((item) => <AppPressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: category === item.id }} onPress={() => { setCategory(category === item.id ? null : item.id); Keyboard.dismiss(); }} style={[styles.chip, category === item.id && styles.chipSelected]}><Ionicons name={icons[item.id]} size={18} color={colors.brand} /><AppText variant="label">{item.label}</AppText></AppPressable>)}</View></View>}
    {searching || category ? <View style={styles.section}><AppText variant="heading" accessibilityRole="header">{searching ? 'Resultados' : foodCategories.find((item) => item.id === category)?.label}</AppText><AppText variant="caption" tone="muted">{resultCountLabel(results.length)}{results.length === 30 ? ' · mostrando los primeros 30' : ''}</AppText><View style={styles.card}>{results.length ? rows(results, searching ? deferredQuery : '') : <View style={styles.empty}><Ionicons name="search-outline" size={28} color={colors.brand} /><AppText variant="strong">No encontramos alimentos</AppText><AppText tone="muted">Prueba con otro nombre, revisa la escritura o busca pollo, palta o marraqueta.</AppText></View>}</View></View> : <>
      {choices.label === 'Recientes' && <View style={styles.section}><AppText variant="heading" accessibilityRole="header">Recientes</AppText><View style={styles.card}>{rows(choices.foods)}</View></View>}
      {!!frequent.length && <View style={styles.section}><AppText variant="heading" accessibilityRole="header">Frecuentes</AppText><View style={styles.card}>{rows(frequent)}</View></View>}
      {choices.label === 'Sugeridos' && <View style={styles.section}><AppText variant="heading" accessibilityRole="header">Sugeridos para ti</AppText><View style={styles.card}>{rows(choices.foods)}</View></View>}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl }, mealBox: { gap: spacing.sm }, mealHeader: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, mealText: { flex: 1 }, mealName: { fontFamily: fontFamily.bold },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md, paddingLeft: spacing.md }, input: { flex: 1, minWidth: 0, minHeight: layout.touchTarget, paddingVertical: spacing.md, fontFamily: fontFamily.body, fontSize: 14, color: colors.ink }, clear: { width: layout.touchTarget, height: layout.touchTarget, alignItems: 'center', justifyContent: 'center' },
  section: { gap: spacing.sm }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, chip: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.white, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.white }, chipSelected: { borderColor: colors.brand, backgroundColor: colors.surface },
  card: { backgroundColor: colors.white, borderRadius: radius.md, paddingHorizontal: spacing.md }, row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line }, rowMain: { flex: 1, minWidth: 0, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm }, thumbnail: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, photo: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', resizeMode: 'cover' }, description: { flex: 1, minWidth: 0, gap: spacing.xs }, add: { width: layout.touchTarget, height: layout.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.surfaceLow }, highlight: { color: colors.brand, textDecorationLine: 'underline' }, empty: { paddingVertical: spacing.xl, gap: spacing.sm },
});
