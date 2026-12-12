import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { AppPressable } from '../../../components/ui/AppPressable';
import { AppText } from '../../../components/ui/AppText';
import { foodCatalog, type MealPreferences } from '@strongerfit/nutrition-engine';
import { colors, layout, radius, spacing } from '../../../theme';

const names = (ids: string[]) => ids.map((id) => foodCatalog.find((food) => food.id === id)?.name ?? id).join(', ');

type Target = { kcal: number; protein: number; carbs: number; fat: number } | null;

export function NutritionCard({ exclusions, dietFocus, preferences, trainingDayTargets, target, onAdjust, onGoals }: {
  exclusions: string[]; dietFocus: string; preferences: MealPreferences; trainingDayTargets: boolean; target: Target; onAdjust: () => void; onGoals: () => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitle}>
          <Ionicons name="restaurant-outline" size={20} color={colors.brand} />
          <AppText variant="header" accessibilityRole="header" style={styles.titleText}>Nutrición y restricciones</AppText>
        </View>
        <AppPressable accessibilityRole="button" accessibilityLabel="Ajustar nutrición y restricciones" onPress={onAdjust} style={styles.editBtn}>
          <Ionicons name="options-outline" size={16} color={colors.brand} />
          <AppText variant="label" tone="brand">Ajustar</AppText>
        </AppPressable>
      </View>

      <View style={styles.card}>
        <AppPressable accessibilityRole="button" accessibilityLabel={target ? `Meta diaria ${target.kcal} kcal. Ajustar metas nutricionales` : 'Calcular metas nutricionales'}
          onPress={onGoals} style={({ pressed }) => [styles.dietRow, pressed && styles.pressed]}>
          <View style={styles.dietIcon}><Ionicons name="flame-outline" size={20} color={colors.brand} /></View>
          <View style={styles.dietText}>
            <AppText variant="label" tone="muted">Meta diaria estimada</AppText>
            <AppText variant="strong">{target ? `${target.kcal} kcal · P ${target.protein} g · C ${target.carbs} g · G ${target.fat} g` : 'Sin calcular'}</AppText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </AppPressable>
        <View style={styles.group}>
          <AppText variant="label" tone="muted">Exclusiones obligatorias</AppText>
          {exclusions.length ? <View style={styles.chipRow}>
            {exclusions.map((item) => <View key={item} style={styles.chip}>
              <Ionicons name="alert-circle-outline" size={13} color={colors.error} />
              <AppText variant="label" style={styles.chipText}>Sin {item}</AppText>
            </View>)}
          </View> : <AppText tone="muted">Sin exclusiones declaradas.</AppText>}
          <AppText variant="caption" tone="muted">Se aplican como restricción obligatoria al plan de comidas de la semana.</AppText>
        </View>

        <View style={styles.group}>
          <AppText variant="label" tone="muted">Plan de comidas</AppText>
          <AppText>{preferences.mealsPerDay} comidas al día{trainingDayTargets ? ' · más energía los días que entrenas' : ''}</AppText>
          <AppText variant="caption" tone="muted">Preferidos: {preferences.preferred.length ? names(preferences.preferred) : 'ninguno'}</AppText>
          <AppText variant="caption" tone="muted">No te gustan: {preferences.disliked.length ? names(preferences.disliked) : 'ninguno'}</AppText>
        </View>

        <View style={styles.group}>
          <AppText variant="label" tone="muted">Enfoque dietario</AppText>
          <View style={styles.dietRow}>
            <View style={styles.dietIcon}>
              <Ionicons name="leaf-outline" size={20} color={colors.brand} />
            </View>
            <AppText variant={dietFocus ? 'strong' : 'body'} tone={dietFocus ? 'default' : 'muted'} style={styles.dietText}>
              {dietFocus || 'Sin preferencia definida'}
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  sectionTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titleText: { flexShrink: 1 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: layout.touchTarget, paddingHorizontal: spacing.xs },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.lg },
  group: { gap: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '100%',
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: '#FFDAD8',
  },
  chipText: { color: colors.error, flexShrink: 1 },
  dietRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    backgroundColor: colors.canvas, borderRadius: radius.sm, padding: spacing.md,
  },
  dietIcon: {
    width: 34, height: 34, borderRadius: radius.sm,
    backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center',
  },
  dietText: { flex: 1 },
  pressed: { opacity: 0.7 },
});
