import { AppPressable } from '../../components/ui/AppPressable';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { AppDialog } from '../../components/ui/AppDialog';
import { AppText } from '../../components/ui/AppText';
import { PreviewNotice } from '../../components/ui/PreviewNotice';
import { colors, layout, radius, spacing } from '../../theme';
import { AddFoodSheet } from './components/AddFoodSheet';
import { DiaryBalance } from './components/DiaryBalance';
import { DiaryDateSelector } from './components/DiaryDateSelector';
import { DiaryMealCard } from './components/DiaryMealCard';
import { diaryTotals, todayDateKey, type DiaryEntry } from './domain/diary';
import type { MealId, Nutrients } from './domain/food-entry';
import { mealForHour } from './domain/meal-time';
import { formatDiaryDate, formatKcal, mealLabels } from './presentation';

const meals: MealId[] = ['breakfast', 'lunch', 'snack', 'dinner'];
type Props = {
  date: string; entries: DiaryEntry[]; targets: Nutrients | null; burnedKcal?: number | null; isPreview: boolean;
  onMoveDate: (direction: number) => void; onToday: () => void;
  onAdd: (meal: MealId) => void; onEdit: (entry: DiaryEntry) => void; onDelete: (meal: MealId) => void;
  onAdjustGoals: () => void; onMealPlan: () => void; onPhoto: () => void; onBarcode: () => void; mealPlanSummary: string | null;
  // Aviso de una escritura fallida del diario (SY-04).
  writeNotice?: ReactNode;
  // Control externo de la hoja de agregar (p. ej. el CTA de la bienvenida): si se pasa, la hoja es controlada.
  // `onAddSheetChange` avisa cada apertura o cierre; la comida sugerida sale de la hora local.
  addSheetOpen?: boolean; onAddSheetChange?: (open: boolean) => void;
  // Reabre la bienvenida guiada desde el enlace "¿Cómo funciona?" del encabezado.
  onShowWelcome?: () => void;
  onSources?: () => void;
};

export function NutritionScreen({ date, entries, targets, burnedKcal, isPreview, onMoveDate, onToday, onAdd, onEdit, onDelete, onAdjustGoals, onMealPlan, onPhoto, onBarcode, mealPlanSummary, writeNotice, addSheetOpen, onAddSheetChange, onShowWelcome, onSources }: Props) {
  const [deleting, setDeleting] = useState<MealId | null>(null);
  const [notice, setNotice] = useState('');
  const [sheetOpenInternal, setSheetOpenInternal] = useState(false);
  const [sheetMeal, setSheetMeal] = useState<MealId>('breakfast');
  const sheetOpen = addSheetOpen ?? sheetOpenInternal;
  function setSheetOpen(open: boolean) {
    setSheetOpenInternal(open);
    onAddSheetChange?.(open);
  }
  // La comida sugerida se calcula con la hora local en cada apertura (false -> true), propia o controlada.
  const [wasOpen, setWasOpen] = useState(sheetOpen);
  if (sheetOpen !== wasOpen) {
    setWasOpen(sheetOpen);
    if (sheetOpen) setSheetMeal(mealForHour(new Date().getHours()));
  }
  const consumed = diaryTotals(entries);
  const deletingTotal = diaryTotals(entries.filter((entry) => entry.meal === deleting));

  function moveDate(direction: number) {
    setNotice('');
    onMoveDate(direction);
  }

  return (
    <Screen>
      {writeNotice}
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">Alimentación</AppText>
        <AppText variant="caption" tone="muted">Registra lo que comes, mira cómo vas y organiza tu semana.</AppText>
        {onShowWelcome && <AppButton variant="ghost" label="¿Cómo funciona?" icon="help-circle-outline" onPress={onShowWelcome} style={styles.how} />}
      </View>
      <Card tone="hero" style={styles.hero}>
        <AppText variant="heading" tone="hero">¿Qué comiste?</AppText>
        <AppButton variant="accent" label="Agregar comida" icon="add-outline" onPress={() => setSheetOpen(true)} />
      </Card>
      <DiaryDateSelector date={date} onPrevious={() => moveDate(-1)} onNext={() => moveDate(1)} onToday={() => { setNotice(''); onToday(); }} />
      {isPreview && <PreviewNotice>Vista previa · Diario de ejemplo y cambios solo en memoria</PreviewNotice>}
      <AppPressable accessibilityRole="button" accessibilityLabel="Abrir plan de comidas de la semana" onPress={onMealPlan}
        style={({ pressed }) => [styles.plan, pressed && styles.pressed]}>
        <View style={styles.planIcon}><Ionicons name="calendar-outline" size={22} color={colors.brand} /></View>
        <View style={styles.planText}>
          <AppText variant="header">Plan de comidas de la semana</AppText>
          <AppText variant="caption" tone="muted">{mealPlanSummary ?? 'Genera una propuesta de comidas para la semana'}</AppText>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </AppPressable>
      <DiaryBalance consumed={consumed} targets={targets} burnedKcal={burnedKcal} onAdjust={onAdjustGoals} />
      {!!notice && <AppText accessibilityLiveRegion="polite" variant="label" tone="brand">{notice}</AppText>}
      {entries.length === 0 && <AppText tone="muted">{date === todayDateKey() ? 'Aún no registras nada hoy. Toca «Agregar comida» para empezar.' : 'No hay registros este día.'}</AppText>}
      {meals.map((meal) => <DiaryMealCard key={`${date}-${meal}`} meal={meal} entries={entries.filter((entry) => entry.meal === meal)}
        onAdd={() => onAdd(meal)} onEdit={onEdit} onDelete={() => setDeleting(meal)} />)}
      {onSources && <AppButton variant="ghost" label="Fuentes y licencias" icon="document-text-outline" onPress={onSources} />}

      <AddFoodSheet visible={sheetOpen} meal={sheetMeal} onMealChange={setSheetMeal} onClose={() => setSheetOpen(false)}
        onSearch={(meal) => { setSheetOpen(false); onAdd(meal); }}
        onBarcode={() => { setSheetOpen(false); onBarcode(); }}
        onPhoto={() => { setSheetOpen(false); onPhoto(); }} />

      <AppDialog title="¿Eliminar registro?" visible={deleting !== null} onClose={() => setDeleting(null)}>
        <Ionicons name="trash-outline" size={32} color={colors.error} />
        <AppText>Se eliminarán los registros de {deleting ? mealLabels[deleting] : ''} del {formatDiaryDate(date).toLowerCase()} ({formatKcal(deletingTotal.kcal)} kcal).</AppText>
        <AppButton label="Sí, eliminar" onPress={() => {
          if (deleting) { onDelete(deleting); setNotice(`Registros de ${mealLabels[deleting]} eliminados.`); }
          setDeleting(null);
        }} style={styles.deleteButton} />
        <AppButton label="Cancelar" variant="secondary" onPress={() => setDeleting(null)} />
      </AppDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  how: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  plan: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
    borderRadius: radius.lg,
    padding: spacing.lg,
    minHeight: layout.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  planIcon: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  planText: { flex: 1, gap: spacing.xs },
  hero: { gap: spacing.md },
  pressed: { opacity: 0.8 },
  deleteButton: { backgroundColor: colors.error },
});
