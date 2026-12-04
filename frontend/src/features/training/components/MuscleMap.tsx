import { exerciseById } from '@strongerfit/training-engine';
import Body from 'react-native-body-highlighter';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../../../components/ui/AppText';
import { colors, spacing } from '../../../theme';
import { defaultSide, muscleSlugs, musclesLabel } from '../domain/muscle-map';

const PALETTE = [colors.musclePrimary, colors.muscleSecondary];
// La silueta de la librería mide 200 x 400 con scale 1.
const SCALE = { sm: 0.16, lg: 0.5 } as const;

function Dot({ color, label }: { color: string; label: string }) {
  return <View style={styles.legendItem}>
    <View style={[styles.dot, { backgroundColor: color }]} />
    <AppText variant="caption" tone="muted">{label}</AppText>
  </View>;
}

// Mapa anatómico de los músculos que trabaja un ejercicio (principal en rojo, secundarios en rosa).
export function MuscleMap({ exerciseId, size, height }: { exerciseId: string; size: 'sm' | 'lg'; height?: number }) {
  const exercise = exerciseById(exerciseId);
  if (!exercise) return null;
  const data = muscleSlugs(exercise.primary, exercise.secondary);
  // `height` permite ajustar el alto de cada silueta (px) sin cambiar de variante.
  const scale = height ? height / 400 : SCALE[size];
  const body = (side: 'front' | 'back') => <Body key={side} data={data} side={side} scale={scale} colors={PALETTE}
    border="none" defaultFill={colors.muscleBase} />;

  return <View accessible accessibilityRole="image" accessibilityLabel={musclesLabel(exercise.primary, exercise.secondary)}
    style={styles.root}>
    <View style={styles.bodies}>
      {size === 'lg' ? <>{body('front')}{body('back')}</> : body(defaultSide(exercise.primary))}
    </View>
    {size === 'lg' && <View style={styles.legend}>
      <Dot color={colors.musclePrimary} label="Principal" />
      <Dot color={colors.muscleSecondary} label="Secundario" />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: spacing.sm },
  bodies: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  legend: { flexDirection: 'row', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
