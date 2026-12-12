import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { radius } from '../theme';

const sources = {
  mark: require('../../assets/brand/logo-mark.png'),
  full: require('../../assets/brand/logo-full.png'),
};

// Relación ancho/alto real de assets/brand/logo-full.png (740x712).
const FULL_ASPECT_RATIO = 740 / 712;

// Logo de StrongerFit (brazo con mancuerna y bol). Generado desde assets/brand/logo-source.png
// con scripts/build-icons.mjs. Va sobre su propio fondo oscuro: no usar sobre fondos claros sin él.
export function Logo({ size = 64, variant = 'mark', style }: { size?: number; variant?: 'mark' | 'full'; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={sources[variant]}
      accessibilityRole="image"
      accessibilityLabel="StrongerFit"
      style={[
        { width: size, height: size, borderRadius: variant === 'mark' ? radius.md : radius.lg },
        variant === 'full' && { height: undefined, aspectRatio: FULL_ASPECT_RATIO },
        style,
      ]}
      resizeMode="contain"
    />
  );
}
