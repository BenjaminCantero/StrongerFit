import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { colors } from '../theme';
import { sparkVectors } from './sparks';
import { duration } from './tokens';

const SPARKS = sparkVectors(8, 1);

function Spark({ x, y, progress, reach }: { x: number; y: number; progress: SharedValue<number>; reach: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateX: x * reach * progress.value }, { translateY: y * reach * progress.value }, { scale: 1 - progress.value * 0.5 }],
  }));
  return <Animated.View style={[styles.spark, style]} />;
}

// Insignia estática para "reducir movimiento": aparece 1 s. El `key` del padre la reinicia en cada disparo.
function ReducedBadge() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setVisible(false), 1000);
    return () => clearTimeout(id);
  }, []);
  return visible ? <View style={styles.badge}><Ionicons name="checkmark" size={20} color={colors.ink} /></View> : null;
}

// `trigger` es un contador de eventos que empieza en 0: cualquier valor distinto de 0 se reproduce al montar.
// Celebración breve (serie completada, meta de proteína, récord). Cambia `trigger` para dispararla.
export function Celebrate({ trigger, size = 96 }: { trigger: number; size?: number }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(1);
  const ring = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - progress.value), transform: [{ scale: 0.4 + progress.value * 0.8 }] }));

  useEffect(() => {
    if (!trigger || reduced) return;
    progress.set(0);
    progress.set(withTiming(1, { duration: duration.slow }));
  }, [trigger, reduced, progress]);

  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
    {reduced ? (trigger ? <ReducedBadge key={trigger} /> : null)
      : <View style={{ width: size, height: size }}>
        <Animated.View style={[styles.ring, { borderRadius: size / 2 }, ring]} />
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          {SPARKS.map((s, i) => <Spark key={i} x={s.x} y={s.y} progress={progress} reach={size / 2} />)}
        </View>
      </View>}
  </View>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderWidth: 4, borderColor: colors.accent },
  spark: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  badge: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
