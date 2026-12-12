import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { AppText } from '../components/ui/AppText';
import { countAt } from './math';
import { duration } from './tokens';

type TextProps = Pick<ComponentProps<typeof AppText>, 'variant' | 'tone' | 'style'>;

// Número que sube desde el valor anterior hasta el nuevo. Lectores de pantalla reciben el valor final.
export function CountUp({ value, decimals = 0, suffix = '', ...text }: TextProps & { value: number; decimals?: number; suffix?: string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const from = useRef(shown);

  useEffect(() => {
    if (reduced) { setShown(value); return; }
    const start = Date.now();
    const origin = from.current;
    let frame = requestAnimationFrame(function tick() {
      const t = (Date.now() - start) / duration.slow;
      const next = countAt(origin, value, t, decimals);
      from.current = next; // un cambio a mitad de cuenta reinicia desde el número en pantalla
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, decimals, reduced]);

  const label = `${value.toFixed(decimals)}${suffix}`;
  return <AppText {...text} accessibilityLabel={label} style={[{ fontVariant: ['tabular-nums'] }, text.style]}>
    {shown.toFixed(decimals)}{suffix}
  </AppText>;
}
