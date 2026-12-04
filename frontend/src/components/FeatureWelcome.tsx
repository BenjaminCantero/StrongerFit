import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, type ComponentProps } from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Celebrate } from '../motion';
import { colors, layout, radius, spacing } from '../theme';
import { Logo } from './Logo';
import { AppButton } from './ui/AppButton';
import { AppText } from './ui/AppText';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// Un paso de la bienvenida. `icon` es opcional: el primer paso puede mostrar el logo en su lugar.
// `items` es una lista corta de filas con icono y texto bajo el cuerpo.
export type WelcomeStep = { icon?: IconName; title: string; body: string; items?: { icon: IconName; text: string }[] };

type Props = {
  steps: WelcomeStep[]; ctaLabel: string; ctaIcon?: IconName; showLogo?: boolean;
  onClose: () => void; onStart: () => void;
};

// Bienvenida guiada a pantalla completa, reutilizable por cada sección.
// `onClose` corre al saltar o cerrar; `onStart` desde el botón final. El padre marca la bienvenida como vista.
export function FeatureWelcome({ steps, ctaLabel, ctaIcon, showLogo, onClose, onStart }: Props) {
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [celebrate, setCelebrate] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const last = steps.length - 1;

  // Las páginas fuera de pantalla no deben leerse con lector de pantalla.
  const hiddenUnless = (index: number) => index === step ? {} : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  function goTo(next: number) {
    scroller.current?.scrollTo({ x: next * width, animated: true });
    reach(next);
  }
  function reach(next: number) {
    if (next < 0 || next > last) return;
    setStep(next);
    // La celebración se dispara al llegar por primera vez al último paso.
    if (next === last) setCelebrate((count) => count || 1);
  }
  function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    // Respaldo: en web no siempre llega onMomentumScrollEnd, por eso también se escucha onScroll.
    reach(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  return (
    <Modal visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.top}>
          <AppButton variant="ghost" label="Saltar" onPress={onClose} />
        </View>
        <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScrollEnd} onScroll={onScrollEnd} scrollEventThrottle={16} style={styles.pager}>
          {steps.map((item, index) => (
            <View key={item.title} style={[styles.page, { width }]} {...hiddenUnless(index)}>
              {index === 0 && showLogo ? <Logo size={72} /> : item.icon && <Ionicons name={item.icon} size={56} color={colors.accent} />}
              <AppText variant="title" tone="hero" accessibilityRole="header">{item.title}</AppText>
              <AppText tone="hero">{item.body}</AppText>
              {item.items?.map(({ icon, text }) => (
                <View key={icon} style={styles.way}>
                  <Ionicons name={icon} size={24} color={colors.accent} />
                  <AppText tone="hero" style={styles.wayText}>{text}</AppText>
                </View>
              ))}
              {index === last && (
                <View style={styles.cta}>
                  <AppButton variant="accent" label={ctaLabel} icon={ctaIcon} onPress={onStart} />
                  <Celebrate trigger={celebrate} />
                </View>
              )}
            </View>
          ))}
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.dots} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Paso ${step + 1} de ${steps.length}`}>
            {steps.map((item, index) => <View key={item.title} style={[styles.dot, index === step && styles.dotActive]} />)}
          </View>
          {step < last && <AppButton variant="accent" label="Siguiente" onPress={() => goTo(step + 1)} />}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.hero },
  top: { alignItems: 'flex-end', paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  pager: { flex: 1 },
  page: { flex: 1, justifyContent: 'center', gap: spacing.lg, paddingHorizontal: spacing.xl },
  way: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.touchTarget },
  wayText: { flex: 1 },
  cta: { marginTop: spacing.md, justifyContent: 'center' },
  footer: { gap: spacing.lg, padding: spacing.xl, minHeight: 120, justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.heroTrack },
  dotActive: { backgroundColor: colors.accent },
});
