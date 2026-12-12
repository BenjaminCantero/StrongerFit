import { useRouter } from 'expo-router';
import { MealPlanScreen } from '../features/nutrition/MealPlanScreen';
import { todayDateKey } from '../features/nutrition/domain/diary';
import { mealEntry, weekdayIndex } from '../features/nutrition/domain/meal-plan';
import { useDiaryWrite, useMealPlan, useSaveMealPlan, useSwapMeals } from '../features/nutrition/useNutrition';
import { useNutritionDiary } from '../features/nutrition/useNutritionDiary';
import { useProfile } from '../features/profile/useProfile';
import { readMealPlan } from '@strongerfit/nutrition-engine';
import { weekStart } from '../shared/calendar';
import { DataError } from '../lib/data/errors';
import { NutritionReadError } from '../features/nutrition/components/NutritionReadError';
import { Screen } from '../components/Screen';
import { AppText } from '../components/ui/AppText';

export default function MealPlanRoute() {
  const router = useRouter();
  const { profile } = useProfile();
  const diary = useNutritionDiary();
  const save = useSaveMealPlan();
  const swap = useSwapMeals();
  const write = useDiaryWrite();
  const today = todayDateKey();
  const targetId = profile.nutritionPlan?.id;
  const current = profile.mealPlan;
  const meals = useMealPlan();
  if (diary.targetsError || meals.error) return <Screen>
    <NutritionReadError error={diary.targetsError ?? meals.error} label="tu meta o el plan de comidas"
      retry={() => Promise.all([diary.retryRead(), meals.refetch()])} />
  </Screen>;
  if (diary.targetsLoading || meals.isPending) return <Screen><AppText>Cargando tu plan de comidas…</AppText></Screen>;
  return <MealPlanScreen profile={profile} targets={diary.targets} todayIndex={weekdayIndex(today)}
    onSave={async (plan) => {
      if (!targetId) throw new DataError('invalid', 'Vuelve a cargar tu meta antes de guardar el plan.');
      await save.mutateAsync({ plan: readMealPlan(plan), nutritionTargetId: targetId, weekStart: weekStart(today) });
    }}
    onSwap={async (plan) => {
      if (!current?.id) throw new DataError('invalid');
      await swap.mutateAsync({ planId: current.id, before: readMealPlan(current), after: readMealPlan(plan) });
    }}
    onRegister={async (day, slot) => {
      const meal = profile.mealPlan?.days[day]?.meals.find((item) => item.meal === slot);
      if (!meal) throw new DataError('invalid');
      await write.mutateAsync({ kind: 'add', date: today, entry: mealEntry(meal) });
    }}
    onGoals={() => router.push('/nutrition-goals')} onProfile={() => router.navigate('/profile')} />;
}
