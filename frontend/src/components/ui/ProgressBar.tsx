import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, radius } from '../../theme';
import { duration } from '../../motion/tokens';

export function ProgressBar({ value, target, label, color = colors.brand, trackColor = colors.surfaceHigh }: {
  value: number; target: number; label: string; color?: string; trackColor?: string;
}) {
  const ratio = target > 0 ? Math.max(0, Math.min(1, value / target)) : 0;
  const reduced = useReducedMotion();
  const fill = useSharedValue(reduced ? ratio : 0);
  useEffect(() => { fill.value = reduced ? ratio : withTiming(ratio, { duration: duration.slow }); }, [ratio, reduced, fill]);
  const animated = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100), text: `${value} de ${target}` }}
      style={[styles.track, { backgroundColor: trackColor }]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, animated]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 7, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
