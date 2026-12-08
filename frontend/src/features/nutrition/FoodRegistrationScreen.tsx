import { useState } from 'react';
import { AppPressable } from '../../components/ui/AppPressable';
import { usePreviewMode } from '../dev/previewMode';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Screen } from '../../components/Screen';
import { AppButton } from '../../components/ui/AppButton';
import { AppText } from '../../components/ui/AppText';
import { PreviewNotice } from '../../components/ui/PreviewNotice';
import { Card } from '../../components/ui/Card';
import { colors, layout, spacing } from '../../theme';
import { FoodSearch } from './components/FoodSearch';
import { FoodSummary } from './components/FoodSummary';
import { FoodSuggestions } from './components/FoodSuggestions';
import { MealSelector } from './components/MealSelector';
import { NutrientBreakdown } from './components/NutrientBreakdown';
import { QuantityCard } from './components/QuantityCard';
import { canConfirm, quickFoodEntry, type Food, type FoodEntry, type InitialFoodDraft } from './domain/food-entry';
import type { DiaryEntry } from './domain/diary';
import { useFoodEntry } from './useFoodEntry';
import { MealBuilder } from './MealBuilder';
import { savedFoodEntry, type SavedFood } from './domain/saved-food';
import { useSavedFoods, useSaveSavedFood, useDeleteSavedFood } from './useNutrition';

type Props = { foods: readonly Food[]; entries: readonly DiaryEntry[]; initial?: InitialFoodDraft; onExit: () => void; onSave: (entry: FoodEntry) => void };

export function FoodRegistrationScreen({ foods, entries, initial, onExit, onSave }: Props) {
  if (!foods.length) return (
    <Screen title="Alimentación" safeBottom>
      <Card>
        <AppText variant="heading">El catálogo aún no está disponible</AppText>
        <AppText tone="muted">Aquí podrás buscar alimentos y registrar tus comidas cuando haya datos disponibles.</AppText>
        <AppButton label="Volver a Alimentación" onPress={onExit} />
      </Card>
    </Screen>
  );
  return <FoodEntryPanel foods={foods} entries={entries} initial={initial} onExit={onExit} onSave={onSave} />;
}

function FoodEntryPanel({ foods, entries, initial, onExit, onSave }: Props) {
  const { state, food, totals, suggestions, send, confirm } = useFoodEntry(foods, initial);
  const { draft } = state;
  const preview = usePreviewMode();
  const [showDetail, setShowDetail] = useState(!!initial?.entry);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [builder, setBuilder] = useState<false | SavedFood | 'new'>(false);
  const [deleting, setDeleting] = useState<SavedFood | null>(null);
  const [savedError, setSavedError] = useState('');
  const savedFoods = useSavedFoods();
  const saveFood = useSaveSavedFood();
  const deleteFood = useDeleteSavedFood();

  return (
    <View style={styles.screen}>
      <Screen>
        {preview && <PreviewNotice>Vista previa · Catálogo de ejemplo</PreviewNotice>}
        {builder ? <MealBuilder foods={foods} entries={entries} meal={draft.meal} saved={builder === 'new' ? undefined : builder} onCancel={() => setBuilder(false)}
          onConfirm={async (entry, save, id) => {
            if (save) await saveFood.mutateAsync({ id, name: entry.name!, items: entry.items.map(({ foodId, grams }) => ({ foodId, grams })) });
            if (id) setBuilder(false); else onSave(entry);
          }} /> : <>{!!savedError && <AppText style={{ color: colors.error }}>{savedError}</AppText>}
        {savedFoods.isError && <AppText style={{ color: colors.error }}>No pudimos cargar tus comidas guardadas.</AppText>}
        {deleting && <Card><AppText>¿Eliminar {deleting.name} de tus comidas?</AppText><AppButton label="Eliminar comida" variant="danger" onPress={() => { void deleteFood.mutateAsync(deleting.id).then(() => setDeleting(null)).catch(() => setSavedError('No pudimos eliminar la comida.')); }} /><AppButton label="Cancelar" variant="ghost" onPress={() => setDeleting(null)} /></Card>}
        {!showDetail ? <FoodSearch foods={foods} entries={entries} meal={draft.meal} onMeal={(meal) => send({ type: 'select-meal', meal })} onBuilder={() => setBuilder('new')} savedFoods={savedFoods.data ?? []}
          onSavedAdd={(saved) => { const entry = savedFoodEntry(saved, foods, draft.meal); if (entry) onSave(entry); else setSavedError('Uno o más alimentos de esta comida ya no están disponibles.'); }}
          onSavedEdit={setBuilder} onSavedDelete={setDeleting} onQuickAdd={(food) => { const entry = quickFoodEntry(food, draft.meal); if (entry) onSave(entry); }} onSelect={(foodId) => { send({ type: 'select-food', foodId }); setShowDetail(true); }} /> : <>
          <AppPressable accessibilityRole="button" onPress={() => setShowDetail(false)}><AppText variant="label" tone="brand">Buscar otro alimento</AppText></AppPressable>
          <FoodSummary food={food} />
          <QuantityCard food={food} draft={draft} onMode={(mode) => send({ type: 'set-mode', mode })}
            onQuantity={(value) => send({ type: 'set-quantity', value })}
            onAdjust={(delta) => send({ type: 'adjust-grams', delta })}
            onPortion={(grams) => send({ type: 'set-grams', grams })} />
          <NutrientBreakdown nutrients={totals} meal={draft.meal} />
          <MealSelector selected={draft.meal} onSelect={(meal) => send({ type: 'select-meal', meal })} />
          {!!suggestions.length && <>
            <AppPressable accessibilityRole="button" accessibilityState={{ expanded: showSuggestions }} onPress={() => setShowSuggestions(!showSuggestions)}>
              <AppText variant="label" tone="brand">{showSuggestions ? 'Ocultar acompañamientos' : 'Ver acompañamientos'}</AppText>
            </AppPressable>
            {showSuggestions && <FoodSuggestions foods={suggestions} selectedIds={draft.sideIds} onToggle={(foodId) => send({ type: 'toggle-side', foodId })} />}
          </>}
        </>}</>}
      </Screen>
      {showDetail && !builder && <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.footer}>
        <View style={styles.footerContent}>
          <AppButton label="Confirmar" icon="checkmark-circle-outline"
            disabled={!canConfirm(state)} onPress={() => { const entry = confirm(); if (entry) onSave(entry); }} style={styles.confirm} />
        </View>
      </SafeAreaView>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  footer: { backgroundColor: colors.canvas, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.surfaceHigh },
  footerContent: { width: '100%', maxWidth: layout.contentWidth, alignSelf: 'center', padding: spacing.lg, gap: spacing.xs },
  confirm: { backgroundColor: colors.brandStrong },
});
