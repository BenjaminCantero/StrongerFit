import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, type ComponentProps } from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo } from '../../../components/Logo';
import { AppButton } from '../../../components/ui/AppButton';
import { AppText } from '../../../components/ui/AppText';
import { Celebrate } from '../../../motion';
import { features } from '../../../shared/features';
import { colors, layout, radius, spacing } from '../../../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ways: { icon: IconName; text: string }[] = [
  { icon: 'search-outline', text: "Buscar: escribe el nombre, por ejemplo 'arroz'." },
  ...(features.barcode ? [{ icon: 'barcode-outline' as const, text: 'Escanear: apunta la cámara al código de barras del envase.' }] : []),
  ...(features.foodPhoto ? [{ icon: 'camera-outline' as const, text: 'Foto: sácale una foto al plato y te damos una estimación.' }] : []),
];

const LAST = 2;

// Bienvenida guiada de tres pasos para quien entra por primera vez a Alimentación.
// `onClose` corre al saltar o cerrar; `onStart` desde el botón final. El padre marca la bienvenida como vista.
export function NutritionWelcome({ visible, onClose, onStart }: { visible: boolean; onClose: () => void; onStart: () => void }) {
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [celebrate, setCelebrate] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);

  // Las páginas fuera de pantalla no deben leerse con lector de pantalla.
  const hiddenUnless = (index: number) => index === step ? {} : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  function goTo(next: number) {
    scroller.current?.scrollTo({ x: next * width, animated: true });
    reach(next);
  }
  function reach(next: number) {
    if (next < 0 || next > LAST) return;
    setStep(next);
    // La celebración se dispara al llegar por primera vez al último paso.
    if (next === LAST) setCelebrate((count) => count || 1);
  }
  function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    // Respaldo: en web no siempre llega onMomentumScrollEnd, por eso también se escucha onScroll.
    reach(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.top}>
          <AppButton variant="ghost" label="Saltar" onPress={onClose} />
        </View>
        <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScrollEnd} onScroll={onScrollEnd} scrollEventThrottle={16} style={styles.pager}>
          <View style={[styles.page, { width }]} {...hiddenUnless(0)}>
            <Logo size={72} />
            <AppText variant="title" tone="hero" accessibilityRole="header">¡Te damos la bienvenida a tu alimentación!</AppText>
            <AppText tone="hero">Aquí anotas lo que comes y te ayudamos a llegar a tu meta, sin complicarte.</AppText>
          </View>
          <View style={[styles.page, { width }]} {...hiddenUnless(1)}>
            <Ionicons name="add-circle-outline" size={56} color={colors.accent} />
            <AppText variant="title" tone="hero" accessibilityRole="header">Agregar es fácil</AppText>
            <AppText tone="hero">Puedes registrar una comida de {ways.length === 1 ? 'una forma' : `${ways.length} formas`}:</AppText>
            {ways.map(({ icon, text }) => (
              <View key={icon} style={styles.way}>
                <Ionicons name={icon} size={24} color={colors.accent} />
                <AppText tone="hero" style={styles.wayText}>{text}</AppText>
              </View>
            ))}
          </View>
          <View style={[styles.page, { width }]} {...hiddenUnless(2)}>
            <Ionicons name="flame-outline" size={56} color={colors.accent} />
            <AppText variant="title" tone="hero" accessibilityRole="header">Tus números, sin complicaciones</AppText>
            <AppText tone="hero">Las calorías son la energía de lo que comes. La proteína ayuda a tus músculos a recuperarse y crecer.</AppText>
            <View style={styles.cta}>
              <AppButton variant="accent" label="Registrar mi primera comida" icon="add-outline" onPress={onStart} />
              <Celebrate trigger={celebrate} />
            </View>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.dots} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Paso ${step + 1} de 3`}>
            {[0, 1, 2].map((index) => <View key={index} style={[styles.dot, index === step && styles.dotActive]} />)}
          </View>
          {step < LAST && <AppButton variant="accent" label="Siguiente" onPress={() => goTo(step + 1)} />}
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
