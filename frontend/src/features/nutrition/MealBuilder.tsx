import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppButton } from '../../components/ui/AppButton';
import { AppPressable } from '../../components/ui/AppPressable';
import { AppText } from '../../components/ui/AppText';
import { Card } from '../../components/ui/Card';
import { colors, fontFamily, spacing } from '../../theme';
import { FoodSearch } from './components/FoodSearch';
import { MealSelector } from './components/MealSelector';
import { defaultFoodName, savedFoodEntry, type SavedFood, type SavedFoodItem } from './domain/saved-food';
import type { DiaryEntry } from './domain/diary';
import type { Food, FoodEntry, MealId } from './domain/food-entry';
import { formatKcal, formatMacro } from './presentation';

type Props = { foods: readonly Food[]; entries: readonly DiaryEntry[]; meal: MealId; saved?: SavedFood; onCancel: () => void;
  onConfirm: (entry: FoodEntry, save: boolean, savedId: string) => Promise<void> };

export function MealBuilder({ foods, entries, meal: initialMeal, saved, onCancel, onConfirm }: Props) {
  const [items, setItems] = useState<SavedFoodItem[]>(saved?.items ?? []);
  const [quantities, setQuantities] = useState<string[]>(() => (saved?.items ?? []).map((item) => String(item.grams)));
  const [name, setName] = useState(saved?.name ?? '');
  const [meal, setMeal] = useState(initialMeal);
  const [searching, setSearching] = useState(!saved);
  const [save, setSave] = useState(!!saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const catalog = new Map(foods.map((food) => [food.id, food]));
  const computedName = defaultFoodName(items.map((item) => catalog.get(item.foodId)?.name ?? item.foodId));
  const entry = savedFoodEntry({ name: name.trim() || computedName, items }, foods, meal);
  const valid = !!entry && name.trim().length <= 120 && quantities.every((q) => /^\d+(?:[.,]\d{1,1})?$/.test(q) && Number(q.replace(',', '.')) >= 1 && Number(q.replace(',', '.')) <= 2000);
  const add = (food: Food) => { if (items.length >= 50) { setError('Una comida puede tener hasta 50 alimentos.'); setSearching(false); return; } setItems((current) => [...current, { foodId: food.id, grams: food.defaultGrams }]); setQuantities((current) => [...current, String(food.defaultGrams)]); setSearching(false); };
  if (searching) return <View style={styles.section}>
    <AppButton label="Volver a mi comida" variant="ghost" onPress={() => setSearching(false)} />
    <AppText variant="heading">Agregar alimentos a mi comida</AppText>
    <FoodSearch foods={foods} entries={entries} meal={meal} onMeal={setMeal} onSelect={(id) => { const food = catalog.get(id); if (food) add(food); }} onQuickAdd={add}
      savedFoods={[]} onSavedAdd={() => {}} onSavedEdit={() => {}} onSavedDelete={() => {}} />
  </View>;
  return <View style={styles.section}>
    <AppText variant="title" accessibilityRole="header">{saved ? 'Editar mi comida' : 'Armar mi comida'}</AppText>
    <AppText tone="muted">Agrega alimentos y ajusta sus cantidades.</AppText>
    {items.map((item, index) => { const food = catalog.get(item.foodId); return <Card key={`${item.foodId}-${index}`} style={styles.section}>
      <AppText variant="strong">{food?.name ?? 'Alimento no disponible'}</AppText>
      <AppText>Gramos</AppText><TextInput accessibilityLabel={`Gramos de ${food?.name ?? item.foodId}`} keyboardType="decimal-pad" value={quantities[index]} onChangeText={(value) => {
        setQuantities((current) => current.map((q, i) => i === index ? value : q));
        const grams = Number(value.replace(',', '.')); setItems((current) => current.map((v, i) => i === index ? { ...v, grams } : v));
      }} style={styles.input} />
      {!!food?.portions?.length && <View style={styles.portions}>{food.portions.map((portion, i) => <AppButton key={i} label={`${portion.label} (${portion.grams} g)`} variant="secondary" onPress={() => {
        setItems((current) => current.map((v, j) => j === index ? { ...v, grams: portion.grams } : v));
        setQuantities((current) => current.map((v, j) => j === index ? String(portion.grams) : v));
      }} />)}</View>}
      <AppButton label={`Quitar ${food?.name ?? 'alimento'}`} variant="danger" onPress={() => { setItems((current) => current.filter((_, i) => i !== index)); setQuantities((current) => current.filter((_, i) => i !== index)); }} />
    </Card>; })}
    <AppButton label="Agregar alimento" icon="add" variant="secondary" onPress={() => setSearching(true)} />
    <AppText>Nombre opcional</AppText><TextInput accessibilityLabel="Nombre de mi comida" placeholder={computedName} placeholderTextColor={colors.muted} maxLength={120} value={name} onChangeText={setName} style={styles.input} />
    {entry && <Card><AppText variant="strong">Total: {formatKcal(entry.nutrients.kcal)} kcal</AppText><AppText>P {formatMacro(entry.nutrients.protein)} g · C {formatMacro(entry.nutrients.carbs)} g · G {formatMacro(entry.nutrients.fat)} g</AppText></Card>}
    {!saved && <><AppText variant="heading">Comida</AppText><MealSelector selected={meal} onSelect={setMeal} />
      <AppPressable accessibilityRole="checkbox" accessibilityState={{ checked: save }} onPress={() => setSave(!save)} style={styles.saveOption}>
        <AppText variant="strong">{save ? '☑' : '☐'} Guardar como mi comida</AppText></AppPressable></>}
    {!!error && <AppText style={{ color: colors.error }}>{error}</AppText>}
    <AppButton label={busy ? 'Guardando…' : saved ? 'Guardar cambios' : 'Confirmar registro'} disabled={!valid || busy} onPress={() => {
      if (!entry) return; setBusy(true); setError(''); void onConfirm(entry, save, saved?.id ?? '').catch(() => setError('No pudimos guardar. Inténtalo nuevamente.')).finally(() => setBusy(false));
    }} />
    <AppButton label="Cancelar" variant="ghost" onPress={onCancel} />
  </View>;
}
const styles = StyleSheet.create({ section: { gap: spacing.md }, portions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, saveOption: { minHeight: 48, justifyContent: 'center', padding: spacing.md, backgroundColor: colors.surface, borderRadius: 8 }, input: { backgroundColor: colors.surface, color: colors.ink, fontFamily: fontFamily.body, padding: spacing.md, minHeight: 48, borderRadius: 8 } });
