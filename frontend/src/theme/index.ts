import tokens from './tokens.json';

export const { colors, spacing, radius, layout } = tokens;

export const fontFamily = {
  body: 'SpaceGroteskRegular',
  medium: 'SpaceGroteskMedium',
  bold: 'SpaceGroteskBold',
  heading: 'BarlowCondensedExtraBold',
} as const;
