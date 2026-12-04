import { useState, type ComponentProps } from 'react';
import { Pressable, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { PRESS_SCALE, spring } from '../../motion/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<ComponentProps<typeof Pressable>, 'className'> & { pressScale?: number | false };

// Los estilos con callback de pressed se resuelven aquí: NativeWind los descartaría y
// Reanimated no los acepta. cssInterop={false} mantiene el bypass de NativeWind.
// En web `hovered` siempre es `false`; y mientras la escala está activa se reemplaza el `transform` propio (usa `pressScale={false}` para conservarlo).
// Al presionar, el control se hunde levemente (salvo con "reducir movimiento").
export function AppPressable({ style, pressScale = PRESS_SCALE, onPressIn, onPressOut, ...props }: Props) {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const active = pressScale !== false && !reduced;
  const resolved = typeof style === 'function'
    ? style({ pressed, hovered: false } as PressableStateCallbackType)
    : style;

  return <AnimatedPressable {...props} cssInterop={false}
    onPressIn={(event) => { setPressed(true); if (active) scale.set(withSpring(pressScale, spring)); onPressIn?.(event); }}
    onPressOut={(event) => { setPressed(false); if (active) scale.set(withSpring(1, spring)); onPressOut?.(event); }}
    style={[resolved as StyleProp<ViewStyle>, active && animated]} />;
}
