import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { staggerDelay } from './math';
import { duration, ENTER_OFFSET } from './tokens';

// Entrada escalonada de tarjetas y filas: sube 8 px y aparece. Más allá del tope, o con
// "reducir movimiento", el elemento se muestra sin animar.
export function EnterView({ index, style, children }: PropsWithChildren<{ index: number; style?: StyleProp<ViewStyle> }>) {
  const reduced = useReducedMotion();
  const delay = staggerDelay(index);
  const entering = reduced || delay === null ? undefined
    : FadeInDown.duration(duration.base).delay(delay).withInitialValues({ opacity: 0, transform: [{ translateY: ENTER_OFFSET }] });
  return <Animated.View entering={entering} style={style}>{children}</Animated.View>;
}
