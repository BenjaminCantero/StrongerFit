import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { NutritionScreen } from '../../features/nutrition/NutritionScreen';
import { entriesForDate, shiftDate, todayDateKey, type DiaryEntry } from '../../features/nutrition/domain/diary';
import type { MealId } from '../../features/nutrition/domain/food-entry';
import { weekdayIndex } from '../../features/nutrition/domain/meal-plan';
import { formatKcal } from '../../features/nutrition/presentation';
import { useNutritionDiary } from '../../features/nutrition/useNutritionDiary';
import { useDiaryWrite } from '../../features/nutrition/useNutrition';
import { NutritionWelcome } from '../../features/nutrition/components/NutritionWelcome';
import { hasSeenWelcome, markWelcomeSeen } from '../../features/nutrition/welcome';
import { DiaryWriteError } from '../../features/nutrition/components/DiaryWriteError';
import { usePreviewMode } from '../../features/dev/previewMode';
import { useProfile } from '../../features/profile/useProfile';
import { useTrainingBurnedKcal } from '../../features/training/useTraining';
import { NutritionReadError } from '../../features/nutrition/components/NutritionReadError';

export default function NutritionRoute() {
  const router = useRouter();
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  const diary = useNutritionDiary();
  const write = useDiaryWrite();
  const previewMode = usePreviewMode();
  const empty = preview === 'empty';
  const { profile } = useProfile(empty);
  const todayPlan = profile.mealPlan?.days[weekdayIndex(todayDateKey())];
  const showSamples = previewMode && !empty;
  const burned = useTrainingBurnedKcal(diary.selectedDate);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  // Se activa si el usuario abre la bienvenida a mano: la lectura pendiente ya no debe abrirla.
  const manual = useRef(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  // Se lee la marca guardada antes de abrir la bienvenida, para no mostrarla un instante a quien ya la vio.
  // Con datos de ejemplo (vista previa de desarrollo) no se abre sola.
  useEffect(() => {
    if (showSamples) return;
    let active = true;
    // Si la lectura falla no se abre sola.
    hasSeenWelcome().then((seen) => { if (active && !manual.current && !seen) setWelcomeOpen(true); }).catch(() => {});
    return () => { active = false; };
  }, [showSamples]);
  function closeWelcome() {
    setWelcomeOpen(false);
    markWelcomeSeen().catch(() => {});
  }
  function startFromWelcome() {
    closeWelcome();
    setAddSheetOpen(true);
  }
  function add(meal: MealId) {
    router.push({ pathname: '/food-entry', params: { meal, date: diary.selectedDate, ...(empty ? { preview: 'empty' } : {}) } });
  }
  function edit(entry: DiaryEntry) {
    router.push({ pathname: '/food-entry', params: { entryId: String(entry.id), date: entry.date } });
  }
  return <>
  <NutritionScreen date={diary.selectedDate} entries={empty ? [] : entriesForDate(diary)} targets={empty ? null : diary.targets}
    burnedKcal={empty ? 0 : burned.isError || burned.isPending ? null : burned.data ?? 0}
    isPreview={showSamples} addSheetOpen={addSheetOpen} onAddSheetChange={setAddSheetOpen}
    onShowWelcome={() => { manual.current = true; setWelcomeOpen(true); }} onAdd={add} onEdit={edit}
    writeNotice={<>
      <DiaryWriteError />
      <NutritionReadError error={diary.readError} label="el diario o tu meta" retry={diary.retryRead} />
      <NutritionReadError error={burned.error} label="el gasto de entrenamiento" retry={burned.refetch} />
    </>}
    onSources={() => router.push('/food-sources')}
    onDelete={(meal) => write.mutate({ kind: 'delete-meal', date: diary.selectedDate, meal })}
    onMoveDate={(direction) => diary.dispatch({ type: 'select-date', date: shiftDate(diary.selectedDate, direction) })}
    onToday={() => diary.dispatch({ type: 'select-date', date: todayDateKey() })}
    onAdjustGoals={() => router.push('/nutrition-goals')} onMealPlan={() => router.push('/meal-plan')}
    onPhoto={() => router.push({ pathname: '/food-photo', params: { date: diary.selectedDate } })}
    onBarcode={() => router.push({ pathname: '/barcode', params: { date: diary.selectedDate } })}
    mealPlanSummary={todayPlan ? `Guardada · Hoy ${formatKcal(todayPlan.totals.kcal)} kcal en 4 comidas` : null} />
  {/* Solo se monta abierta: cada apertura empieza en el paso 1 con estado nuevo. */}
  {welcomeOpen && <NutritionWelcome onClose={closeWelcome} onStart={startFromWelcome} />}
  </>;
}
