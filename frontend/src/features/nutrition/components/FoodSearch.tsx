import { AppPressable } from '../../../components/ui/AppPressable';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useDeferredValue, useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { AppText } from '../../../components/ui/AppText';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { initialFoodChoices, resultCountLabel, searchFoods, type Food, type FoodEntry } from '../domain/food-entry';

export function FoodSearch({ foods, entries, onSelect }: { foods: readonly Food[]; entries: readonly { date: string; items: FoodEntry['items'] }[]; onSelect: (id: string) => void }) {
  const [query, setQuery] = useState('');
  // Resultados con valor diferido: teclear no espera al ranking. Tope de 30 (la pantalla ya es un ScrollView).
  const deferredQuery = useDeferredValue(query);
  const choices = initialFoodChoices(foods, entries);
  const searching = query.trim().length > 0;
  const results = searching ? searchFoods(foods, deferredQuery, 30) : choices.foods;
  return (
    <View style={styles.container}>
      <View style={styles.search}>
        <Ionicons name="search-outline" size={21} color={colors.brand} />
        <TextInput accessibilityLabel="Buscar alimento" placeholder="Buscar alimento…" value={query} selectTextOnFocus
          autoCorrect={false} onChangeText={setQuery}
          style={styles.input} placeholderTextColor={colors.muted} selectionColor={colors.brandSoft} cursorColor={colors.brand} />
        <AppPressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => { setQuery(''); }} style={styles.clear}>
          <Ionicons name="close" size={20} color={colors.muted} />
        </AppPressable>
      </View>
      <View style={styles.results}>
        <AppText variant="caption" tone="muted">{searching ? resultCountLabel(results.length) : choices.label}</AppText>
        {results.length ? results.map((food) => (
          <AppPressable key={food.id} accessibilityRole="button" accessibilityLabel={`Seleccionar ${food.name}`}
            onPress={() => { onSelect(food.id); Keyboard.dismiss(); }} style={styles.result}>
            <AppText variant="strong" style={styles.resultName}>{food.name}</AppText>
            <Ionicons name="chevron-forward" size={18} color={colors.brand} />
          </AppPressable>
        )) : <AppText tone="muted">No encontramos alimentos. Prueba con pollo, palta o marraqueta.</AppText>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md, paddingLeft: spacing.md },
  input: { flex: 1, minWidth: 0, minHeight: layout.touchTarget, paddingVertical: spacing.md, fontFamily: fontFamily.body, fontSize: 14, color: colors.ink },
  clear: { width: layout.touchTarget, height: layout.touchTarget, alignItems: 'center', justifyContent: 'center' },
  results: { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  result: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  resultName: { flex: 1 },
});
