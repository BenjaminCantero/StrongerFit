import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../components/Screen';
import { AppButton } from '../components/ui/AppButton';
import { AppText } from '../components/ui/AppText';
import { EntryAdjustScreen } from '../features/nutrition/EntryAdjustScreen';
import { FoodRegistrationScreen } from '../features/nutrition/FoodRegistrationScreen';
import { foodsCatalog } from '../features/nutrition/data/foods.catalog';
import { isDateKey } from '../features/nutrition/domain/diary';
import { isExternalEntry } from '../features/nutrition/domain/entry-adjust';
import { isMealId, mealForTime, type FoodEntry } from '../features/nutrition/domain/food-entry';
import { useNutritionDiary } from '../features/nutrition/useNutritionDiary';
import { useDiaryWrite } from '../features/nutrition/useNutrition';

export default function FoodEntryRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string; meal?: string; entryId?: string; preview?: string }>();
  const diary = useNutritionDiary();
  const write = useDiaryWrite();
  const existing = params.entryId ? diary.entries.find((entry) => entry.id === Number(params.entryId)) : undefined;
  const date = existing?.date ?? params.date ?? diary.selectedDate;
  const exit = () => router.dismissTo('/nutrition');

  if (!isDateKey(date) || (params.entryId !== undefined && !existing) || (params.meal !== undefined && !isMealId(params.meal))) {
    return <Screen title="Registro no disponible" safeBottom>
      <AppText>La fecha o el registro solicitado no está disponible.</AppText>
      <AppButton label="Volver a Alimentación" onPress={exit} />
    </Screen>;
  }

  function save(entry: FoodEntry) {
    write.mutate(existing ? { kind: 'update', before: existing, entry } : { kind: 'add', date, entry });
    diary.dispatch({ type: 'select-date', date });
    exit();
  }

  const foods = __DEV__ && params.preview === 'empty' ? [] : foodsCatalog;
  // Código de barras o foto: no están en el catálogo, se ajustan gramos y comida.
  if (existing && (existing.items.length > 1 || isExternalEntry(existing, foods))) return <>
    <Stack.Screen options={{ title: 'Editar registro' }} />
    <EntryAdjustScreen entry={existing} onExit={exit} onSave={save} onDelete={() => { write.mutate({ kind: 'delete-entry', entry: existing }); exit(); }} />
  </>;

  return <>
    <Stack.Screen options={{ title: existing ? 'Editar registro' : 'Registro de alimento' }} />
    <FoodRegistrationScreen foods={foods} entries={diary.entries}
      initial={{ meal: isMealId(params.meal) ? params.meal : mealForTime(new Date()), entry: existing }} onExit={exit} onSave={save} />
  </>;
}
