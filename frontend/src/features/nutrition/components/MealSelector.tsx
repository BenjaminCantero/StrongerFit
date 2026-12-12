import { AppPressable } from '../../../components/ui/AppPressable';
import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../../../components/ui/AppText';
import { colors, layout, radius, spacing } from '../../../theme';
import type { MealId } from '../domain/food-entry';
import { mealLabels } from '../presentation';

const meals: { id: MealId; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  { id: 'breakfast', icon: 'sunny-outline' }, { id: 'lunch', icon: 'restaurant-outline' },
  { id: 'snack', icon: 'cafe-outline' }, { id: 'dinner', icon: 'moon-outline' },
];

export function MealSelector({ selected, onSelect }: { selected: MealId; onSelect: (meal: MealId) => void }) {
  return (
    <View role="radiogroup" accessibilityLabel="Momento de comida">
      <View style={styles.row}>
        {meals.map(({ id, icon }) => (
          <AppPressable key={id} accessibilityRole="radio" accessibilityLabel={mealLabels[id]} accessibilityState={{ checked: selected === id }} aria-checked={selected === id}
            onPress={() => onSelect(id)} style={({ pressed }) => [styles.chip, selected === id && styles.selected, pressed && styles.pressed]}>
            <Ionicons name={icon} size={16} color={selected === id ? colors.white : colors.muted} />
            <AppText variant="label" tone={selected === id ? 'white' : 'muted'}>{mealLabels[id]}</AppText>
          </AppPressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: layout.touchTarget, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.surfaceLow },
  selected: { backgroundColor: colors.brand },
  pressed: { opacity: 0.65 },
});
