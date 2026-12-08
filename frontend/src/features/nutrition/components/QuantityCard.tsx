import { AppPressable } from '../../../components/ui/AppPressable';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText } from '../../../components/ui/AppText';
import { Card } from '../../../components/ui/Card';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import type { Food, FoodDraft, QuantityMode } from '../domain/food-entry';
import { nutrientsForGrams } from '../domain/food-entry';
import { formatGrams, formatKcal } from '../presentation';

type Props = {
  food: Food; draft: FoodDraft;
  onMode: (mode: QuantityMode) => void;
  onQuantity: (value: string) => void;
  onAdjust: (delta: number) => void;
  onPortion: (grams: number) => void;
};

export function QuantityCard({ food, draft, onMode, onQuantity, onAdjust, onPortion }: Props) {
  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <AppText variant="label" tone="muted">Cantidad a consumir</AppText>
        <AppPressable accessibilityRole="button" accessibilityLabel="Borrar cantidad" onPress={() => onQuantity('')} style={styles.clear}>
          <Ionicons name="close-circle-outline" size={21} color={colors.muted} />
        </AppPressable>
      </View>
      <View style={styles.modes} role="radiogroup" accessibilityLabel="Unidad de cantidad">
        {(['grams', 'portions'] as const).map((mode) => (
          <AppPressable key={mode} accessibilityRole="radio" accessibilityLabel={mode === 'grams' ? 'Gramos' : 'Porciones'}
            accessibilityState={{ checked: draft.mode === mode }} aria-checked={draft.mode === mode} onPress={() => onMode(mode)}
            style={[styles.mode, draft.mode === mode && styles.selectedMode]}>
            <AppText variant="label" tone={draft.mode === mode ? 'brand' : 'muted'} style={styles.center}>
              {mode === 'grams' ? 'Gramos (g)' : `Porciones (${food.servingGrams} g)`}
            </AppText>
          </AppPressable>
        ))}
      </View>
      <View style={styles.amount}>
        <AppPressable accessibilityRole="button" accessibilityLabel="Reducir cantidad" onPress={() => onAdjust(draft.mode === 'grams' ? -10 : -food.servingGrams)} style={styles.step}><AppText variant="heading">−</AppText></AppPressable>
        <TextInput accessibilityLabel="Cantidad a consumir" value={draft.quantity} onChangeText={onQuantity}
          keyboardType="decimal-pad" selectTextOnFocus maxLength={10}
          placeholder="0" placeholderTextColor={colors.muted} selectionColor={colors.brandSoft} cursorColor={colors.brand} underlineColorAndroid="transparent"
          style={[styles.input, draft.quantity.length > 6 && styles.longInput]} />
        <AppText variant="label" tone="brand">{draft.mode === 'grams' ? 'g' : 'porciones'}</AppText>
        <AppPressable accessibilityRole="button" accessibilityLabel="Aumentar cantidad" onPress={() => onAdjust(draft.mode === 'grams' ? 10 : food.servingGrams)} style={styles.step}><AppText variant="heading">+</AppText></AppPressable>
      </View>
      {draft.grams !== null && draft.grams > 0 && <View style={styles.energy}>
        <AppText variant="metric" tone="brand">{formatKcal(nutrientsForGrams(food, draft.grams).kcal)} kcal</AppText>
        <AppText variant="caption" tone="muted">para {formatGrams(draft.grams)} g</AppText>
      </View>}
      <AppText variant="caption" tone="muted" style={styles.center}>
        {draft.grams !== null && draft.grams > 0 ? `Equivale a ${formatGrams(draft.grams)} g` : 'Usa una cantidad mayor que 0, con hasta 6 decimales.'}
      </AppText>
      {!!food.portions?.length && (
        <View style={styles.portions} accessibilityLabel="Medidas caseras">
          {food.portions.map((portion) => (
            <AppPressable key={portion.label} accessibilityRole="button" accessibilityLabel={`${portion.label}, ${formatGrams(portion.grams)} gramos`}
              accessibilityState={{ selected: draft.grams === portion.grams }} onPress={() => onPortion(portion.grams)}
              style={({ pressed }) => [styles.chip, draft.grams === portion.grams && styles.standard, pressed && styles.pressed]}>
              <AppText variant="label" style={styles.center}>{`${portion.label} · ${formatGrams(portion.grams)} g`}</AppText>
            </AppPressable>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, backgroundColor: colors.white, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  clear: { width: layout.touchTarget, height: layout.touchTarget, alignItems: 'center', justifyContent: 'center' },
  modes: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.xs, gap: spacing.xs },
  mode: { flex: 1, minHeight: layout.touchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  selectedMode: { backgroundColor: colors.white },
  center: { textAlign: 'center' },
  amount: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.sm },
  input: { width: 100, minHeight: 60, fontFamily: fontFamily.heading, fontSize: 32, color: colors.ink, textAlign: 'right', paddingVertical: spacing.sm },
  longInput: { fontSize: 30 },
  energy: { alignItems: 'center' },
  portions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: layout.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: colors.surfaceLow },
  step: { minWidth: layout.touchTarget, minHeight: layout.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.surfaceLow },
  standard: { backgroundColor: colors.brandSoft },
  pressed: { opacity: 0.6 },
});
