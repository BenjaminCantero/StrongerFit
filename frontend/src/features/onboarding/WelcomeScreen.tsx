import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AppButton } from '../../components/ui/AppButton';
import { AppText } from '../../components/ui/AppText';
import { colors, layout, radius, spacing } from '../../theme';
import { isLastSlide, lastSlide, nextSlide, slideFromOffset, welcomeSlides, type WelcomeSlide } from './domain/welcomeSlides';

const count = welcomeSlides.length;

// Cada slide varía la posición de los círculos para que el fondo no se repita igual.
const artLayouts = [
  { a: [300, 36], b: [62, 156], c: [268, 142] },
  { a: [70, 40], b: [300, 150], c: [110, 140] },
  { a: [290, 140], b: [50, 50], c: [240, 40] },
  { a: [180, 30], b: [40, 150], c: [320, 130] },
] as const;

function SlideArt({ icon, index }: { icon: WelcomeSlide['icon']; index: number }) {
  const art = artLayouts[index % artLayouts.length] ?? artLayouts[0];
  return <View style={styles.art} accessible={false} importantForAccessibility="no-hide-descendants">
    <Svg viewBox="0 0 360 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`welcomeGrad${index}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1E4735" />
          <Stop offset="1" stopColor="#356247" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="360" height="180" fill={`url(#welcomeGrad${index})`} />
      <Circle cx={art.a[0]} cy={art.a[1]} r="78" fill="#4A7C59" opacity="0.38" />
      <Circle cx={art.b[0]} cy={art.b[1]} r="68" fill="#4A7C59" opacity="0.28" />
      <Circle cx={art.c[0]} cy={art.c[1]} r="36" fill="#B99A56" opacity="0.2" />
      <Path d="M 36 124 Q 112 76 184 96 T 328 54" stroke="#F8E0A8" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.6" />
      <Circle cx="180" cy="90" r="54" stroke="#DDEADD" strokeWidth="1.5" fill="none" opacity="0.25" />
    </Svg>
    <View style={styles.artIcon}>
      <Ionicons name={icon} size={40} color={colors.brandStrong} />
    </View>
  </View>;
}

function Slide({ slide, index, width, onStart, onSignIn }: {
  slide: WelcomeSlide; index: number; width: number; onStart: () => void; onSignIn: () => void;
}) {
  const last = isLastSlide(index, count);
  return <ScrollView style={{ width }} contentContainerStyle={styles.slideScroll} showsVerticalScrollIndicator={false}>
    <View style={styles.slide} accessible={false}>
      <SlideArt icon={slide.icon} index={index} />
      <View style={styles.copy}>
        <AppText variant="label" tone="brand" style={styles.center}
          accessibilityLabel={`Paso ${index + 1} de ${count}. ${slide.eyebrow}`}>{slide.eyebrow}</AppText>
        <AppText variant="title" accessibilityRole="header" style={styles.center}>{slide.title}</AppText>
        <AppText tone="muted" style={styles.center}>{slide.text}</AppText>
      </View>
      <View style={styles.points}>
        {slide.points.map((point, pointIndex) => <View key={point} style={styles.pointRow}>
          {last
            ? <View style={styles.stepIndex}><AppText variant="label" tone="white">{pointIndex + 1}</AppText></View>
            : <Ionicons name="checkmark-circle" size={20} color={colors.brand} />}
          <AppText style={styles.flex}>{point}</AppText>
        </View>)}
      </View>
      {last && <View style={styles.actions}>
        <AppButton label="Comenzar mi plan" icon="arrow-forward-outline" onPress={onStart} />
        <AppButton label="Ya tengo cuenta" variant="secondary" icon="person-outline" onPress={onSignIn} />
        <AppText variant="caption" tone="muted" style={styles.center}>
          Al terminar el cuestionario revisaremos el aviso de salud y el consentimiento de datos.
        </AppText>
      </View>}
    </View>
  </ScrollView>;
}

export function WelcomeScreen({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const list = useRef<FlatList<WelcomeSlide>>(null);
  const [index, setIndex] = useState(0);
  const last = isLastSlide(index, count);

  const goTo = (target: number) => {
    setIndex(target);
    list.current?.scrollToIndex({ index: target, animated: !reduced });
  };
  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIndex(slideFromOffset(event.nativeEvent.contentOffset.x, width, count));

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <View style={styles.brandMark}>
          <View style={styles.brandDot}>
            <Ionicons name="leaf" size={16} color={colors.white} />
          </View>
          <AppText variant="header" style={styles.brandName}>StrongerFit</AppText>
        </View>
        {!last && <Pressable onPress={() => goTo(lastSlide(count))} hitSlop={12} accessibilityRole="button"
          accessibilityLabel="Saltar la presentación" style={styles.skip}>
          <AppText variant="strong" tone="brand">Saltar</AppText>
        </Pressable>}
      </View>

      <FlatList
        ref={list}
        data={welcomeSlides}
        keyExtractor={(slide) => slide.id}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        renderItem={({ item, index: itemIndex }) =>
          <Slide slide={item} index={itemIndex} width={width} onStart={onStart} onSignIn={onSignIn} />}
      />

      <View style={styles.footer}>
        <View style={styles.dots} accessible accessibilityRole="progressbar"
          accessibilityLabel={`Paso ${index + 1} de ${count}`}
          accessibilityValue={{ min: 1, max: count, now: index + 1 }}>
          {welcomeSlides.map((slide, dotIndex) =>
            <View key={slide.id} style={[styles.dot, dotIndex === index && styles.dotActive]} />)}
        </View>
        {!last && <AppButton label="Siguiente" icon="arrow-forward-outline" onPress={() => goTo(nextSlide(index, count))} />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    minHeight: 56,
  },
  brandMark: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandDot: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.brandStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { color: colors.brandStrong },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  slideScroll: { flexGrow: 1 },
  slide: {
    width: '100%',
    maxWidth: layout.contentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.lg,
  },
  art: {
    height: 200,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.brandStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artIcon: {
    width: 88,
    height: 88,
    borderRadius: radius.pill,
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { gap: spacing.sm },
  center: { textAlign: 'center' },
  points: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceLow,
    borderWidth: 1,
    borderColor: colors.surfaceHigh,
  },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepIndex: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  actions: { gap: spacing.md },
  footer: {
    width: '100%',
    maxWidth: layout.contentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh },
  dotActive: { width: 24, backgroundColor: colors.brand },
});
