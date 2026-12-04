import { StyleSheet, Text, type TextProps } from 'react-native';
import { colors, fontFamily } from '../../theme';

type TextVariant = 'title' | 'heading' | 'header' | 'metric' | 'body' | 'strong' | 'caption' | 'label';

type Props = TextProps & {
  variant?: TextVariant;
  tone?: 'default' | 'muted' | 'brand' | 'white' | 'hero' | 'accent';
};

export function AppText({ variant = 'body', tone = 'default', style, ...props }: Props) {
  return <Text {...props} style={[styles.base, styles[variant], tones[tone], style]} />;
}

const styles = StyleSheet.create({
  base: { color: colors.ink },
  title: { fontFamily: fontFamily.heading, fontSize: 32, lineHeight: 36, textTransform: 'uppercase', letterSpacing: 0.3 },
  heading: { fontFamily: fontFamily.heading, fontSize: 22, lineHeight: 26, textTransform: 'uppercase', letterSpacing: 0.3 },
  header: { fontFamily: fontFamily.heading, fontSize: 19, lineHeight: 23 },
  metric: { fontFamily: fontFamily.heading, fontSize: 34, lineHeight: 38, fontVariant: ['tabular-nums'] },
  body: { fontFamily: fontFamily.body, fontSize: 15, lineHeight: 23 },
  strong: { fontFamily: fontFamily.bold, fontSize: 15, lineHeight: 23 },
  caption: { fontFamily: fontFamily.body, fontSize: 12, lineHeight: 18 },
  label: { fontFamily: fontFamily.bold, fontSize: 12, lineHeight: 18 },
});

const tones = StyleSheet.create({
  default: { color: colors.ink },
  muted: { color: colors.muted },
  brand: { color: colors.brandText },
  white: { color: colors.white },
  hero: { color: colors.heroText },
  accent: { color: colors.accent }, // solo para superficies oscuras (`hero`)
});
