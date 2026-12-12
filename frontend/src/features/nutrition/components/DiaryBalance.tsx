import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppPressable } from '../../../components/ui/AppPressable';
import { AppText } from '../../../components/ui/AppText';
import { Card } from '../../../components/ui/Card';
import { InfoTip } from '../../../components/ui/InfoTip';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { colors, layout, radius, spacing } from '../../../theme';
import type { Nutrients } from '../domain/food-entry';
import { HELP } from '../help';
import { formatKcal } from '../presentation';

const nutrients = [
  { key: 'protein', name: 'Proteínas', color: colors.brand },
  { key: 'carbs', name: 'Carbohidratos', color: colors.gold },
  { key: 'fat', name: 'Grasas', color: colors.muted },
] as const;

export function DiaryBalance({ consumed, targets, burnedKcal = 0, onAdjust }: { consumed: Nutrients; targets: Nutrients | null; burnedKcal?: number | null; onAdjust: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale > 1.2;
  const percent = targets && targets.kcal > 0 ? Math.round(consumed.kcal / targets.kcal * 100) : null;
  const remaining = targets ? Math.round(targets.kcal) - Math.round(consumed.kcal) : null;
  return (
    <Card tone="low" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="heading" accessibilityRole="header">Balance diario</AppText>
          <AppText variant="caption" tone="muted">Tus nutrientes de hoy, calculados desde lo que registras</AppText>
        </View>
        <AppPressable accessibilityRole="button" onPress={onAdjust} style={({ pressed }) => [styles.adjust, pressed && styles.pressed]}>
          <Ionicons name="options-outline" size={16} color={colors.brandText} />
          <AppText variant="label" tone="brand">{targets ? 'Ajustar meta' : 'Calcular mi meta'}</AppText>
        </AppPressable>
      </View>
      <View style={styles.energy}>
        <View style={styles.energyNumbers}>
          <AppText variant="metric">{formatKcal(consumed.kcal)}<AppText variant="caption" tone="muted">{targets ? ` / ${formatKcal(targets.kcal)} kcal` : ' kcal'}</AppText></AppText>
          <View style={styles.kcalLabel}>
            <AppText variant="label" tone="brand">{percent !== null ? `${percent}% de la meta` : 'Meta sin definir'}</AppText>
            <InfoTip title={HELP.kcal.title} body={HELP.kcal.body} />
          </View>
        </View>
        {targets && <ProgressBar value={consumed.kcal} target={targets.kcal} label="Energía diaria en kcal" />}
        <View style={styles.legend}>
          <AppText variant="caption" tone="muted">Consumidas: {formatKcal(consumed.kcal)} kcal</AppText>
          {remaining !== null && <AppText variant="caption" tone="muted">{remaining >= 0 ? 'Restantes' : 'Sobre la meta'}: {formatKcal(Math.abs(remaining))} kcal</AppText>}
          <AppText variant="caption" tone="muted">Quemado entrenando (estimado): {burnedKcal === null ? 'Sin datos disponibles' : `${formatKcal(burnedKcal)} kcal`}</AppText>
          <AppText variant="caption" tone="muted">Balance neto: {burnedKcal === null ? 'Sin datos disponibles' : `${formatKcal(consumed.kcal - burnedKcal)} kcal`}</AppText>
        </View>
      </View>
      <View style={[styles.nutrients, stacked && styles.stacked]}>
        {nutrients.map(({ key, name, color }) => (
          <View key={key} style={[styles.macro, stacked && styles.stackedMacro]}>
            <View style={styles.macroTop}>
              <AppText variant="label" style={styles.macroName}>{name}</AppText>
              <InfoTip title={HELP[key].title} body={HELP[key].body} />
              <View style={[styles.dot, { backgroundColor: color }]} />
            </View>
            <AppText variant="strong">{formatKcal(consumed[key])}<AppText variant="caption" tone="muted">{targets ? ` /\u00A0${formatKcal(targets[key])}\u00A0g` : '\u00A0g'}</AppText></AppText>
            {targets && <ProgressBar value={consumed[key]} target={targets[key]} label={`${name} diarios en gramos`} color={color} />}
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  headerText: { flex: 1, minWidth: 170 },
  adjust: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: layout.touchTarget, paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.6 },
  energy: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.canvas },
  energyNumbers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs },
  nutrients: { flexDirection: 'row', gap: spacing.sm },
  stacked: { flexDirection: 'column' },
  stackedMacro: { flex: 0 },
  macro: { flex: 1, minWidth: 0, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.canvas, gap: spacing.sm },
  macroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginVertical: -12 },
  macroName: { flexShrink: 1, fontSize: 11 },
  kcalLabel: { flexDirection: 'row', alignItems: 'center', marginVertical: -12 },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
});
