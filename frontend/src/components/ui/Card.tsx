import { StyleSheet, View, type ViewProps } from 'react-native';
import { colors, radius, spacing } from '../../theme';

export function Card({ tone = 'default', style, ...props }: ViewProps & { tone?: 'default' | 'low' | 'hero' }) {
  return <View {...props} style={[styles.base, tone === 'low' && styles.low, tone === 'hero' && styles.hero, style]} />;
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.lg },
  low: { backgroundColor: colors.surfaceLow },
  // Tarjeta protagonista oscura (AC2): texto con AppText tone="hero", acentos en lima.
  hero: { backgroundColor: colors.hero },
});
