import { exerciseById } from '@strongerfit/training-engine';
import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, radius } from '../../../theme';
import { framesFor, photoLabel } from '../domain/exercise-photos';
import { exerciseImages } from '../exerciseImages';

const INTERVAL_MS = 1200;
const FADE_MS = 400;

// Fotos reales (dominio público) de la posición inicial y final de un ejercicio.
// Devuelve null si no hay fotos: quien lo usa conserva el pictograma como respaldo.
export function ExercisePhoto({ exerciseId, size }: { exerciseId: string; size: 'lg' | 'sm' }) {
  const frames = framesFor(exerciseImages, exerciseId);
  const reduced = useReducedMotion();
  const final = useSharedValue(0);

  useEffect(() => {
    if (size !== 'lg' || reduced || !frames) return;
    let showFinal = false;
    const timer = setInterval(() => {
      showFinal = !showFinal;
      final.set(withTiming(showFinal ? 1 : 0, { duration: FADE_MS }));
    }, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [size, reduced, frames, final]);

  const finalStyle = useAnimatedStyle(() => ({ opacity: final.get() }));

  if (!frames) return null;
  const label = photoLabel(exerciseById(exerciseId)?.name ?? exerciseId);

  if (size === 'sm') {
    return <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.sm}>
      <Image source={frames[0]} style={styles.fill} resizeMode="cover" />
    </View>;
  }
  // Con movimiento reducido se muestran ambas posiciones lado a lado, sin animar.
  if (reduced) {
    return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.lg, styles.pair]}>
      <Image source={frames[0]} style={styles.half} resizeMode="contain" />
      <Image source={frames[1]} style={styles.half} resizeMode="contain" />
    </View>;
  }
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.lg}>
    <Image source={frames[0]} style={styles.fill} resizeMode="contain" />
    <Animated.View style={[StyleSheet.absoluteFill, finalStyle]}>
      <Image source={frames[1]} style={styles.fill} resizeMode="contain" />
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  lg: { width: '100%', aspectRatio: 1.5, borderRadius: radius.md, backgroundColor: colors.white, overflow: 'hidden' },
  sm: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.white, overflow: 'hidden' },
  pair: { flexDirection: 'row' },
  half: { flex: 1, height: '100%' },
  fill: { width: '100%', height: '100%' },
});
