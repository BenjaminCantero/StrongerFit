import { exerciseById } from '@strongerfit/training-engine';
import { useEffect } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, radius } from '../../../theme';
import { photoLabel, photosFor } from '../domain/exercise-photos';
import { exerciseImages } from '../exerciseImages';

const INTERVAL_MS = 1200;
const FADE_MS = 400;
const TRANSITION_MS = 150;

// Fotos reales (dominio público) de la posición inicial y final de un ejercicio.
// Devuelve null si no hay fotos: quien lo usa conserva el pictograma como respaldo.
export function ExercisePhoto({ exerciseId, size }: { exerciseId: string; size: 'lg' | 'sm' }) {
  const photos = photosFor(exerciseImages, exerciseId);
  const frames = photos?.frames;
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

  if (!photos || !frames) return null;
  const label = photoLabel(exerciseById(exerciseId)?.name ?? exerciseId);

  // Caché en memoria y disco, fundido corto y fondo neutro mientras decodifica.
  const common = { cachePolicy: 'memory-disk', transition: reduced ? 0 : TRANSITION_MS, recyclingKey: exerciseId } as const;
  if (size === 'sm') {
    return <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.sm}>
      <Image source={photos.thumb} style={styles.fill} contentFit="cover" {...common} priority="normal" />
    </View>;
  }
  // Con movimiento reducido se muestran ambas posiciones lado a lado, sin animar.
  if (reduced) {
    return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.lg, styles.pair]}>
      <Image source={frames[0]} style={styles.half} contentFit="contain" {...common} priority="high" />
      <Image source={frames[1]} style={styles.half} contentFit="contain" {...common} priority="high" />
    </View>;
  }
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.lg}>
    <Image source={frames[0]} style={styles.fill} contentFit="contain" {...common} priority="high" />
    <Animated.View style={[StyleSheet.absoluteFill, finalStyle]}>
      <Image source={frames[1]} style={styles.fill} contentFit="contain" {...common} priority="high" />
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  lg: { width: '100%', aspectRatio: 1.5, borderRadius: radius.md, backgroundColor: colors.white, overflow: 'hidden' },
  sm: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.surface, overflow: 'hidden' },
  pair: { flexDirection: 'row' },
  half: { flex: 1, height: '100%' },
  fill: { width: '100%', height: '100%' },
});
