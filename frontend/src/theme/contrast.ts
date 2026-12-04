import tokens from './tokens.json';

type ColorToken = keyof typeof tokens.colors;

// Luminancia relativa WCAG 2.x de un color #RRGGBB.
function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string) {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Pares texto/fondo que usa la app. 4.5 = texto normal; 3 = texto grande o piezas de UI.
// La lima (accent) nunca va como texto sobre fondo claro: solo sobre hero o como relleno con ink.
export const CONTRAST_PAIRS: readonly { fg: ColorToken; bg: ColorToken; min: number }[] = [
  { fg: 'ink', bg: 'canvas', min: 4.5 },
  { fg: 'ink', bg: 'surface', min: 4.5 },
  { fg: 'muted', bg: 'canvas', min: 4.5 },
  { fg: 'muted', bg: 'surface', min: 4.5 },
  { fg: 'muted', bg: 'white', min: 4.5 },
  { fg: 'brandText', bg: 'canvas', min: 4.5 },
  { fg: 'brandText', bg: 'brandSoft', min: 4.5 },
  { fg: 'white', bg: 'brand', min: 4.5 },
  { fg: 'heroText', bg: 'hero', min: 4.5 },
  { fg: 'accent', bg: 'hero', min: 4.5 },
  { fg: 'ink', bg: 'accent', min: 4.5 },
  { fg: 'data', bg: 'white', min: 4.5 },
  { fg: 'data', bg: 'dataSoft', min: 4.5 },
  { fg: 'gold', bg: 'goldSoft', min: 4.5 },
  { fg: 'error', bg: 'canvas', min: 4.5 },
  { fg: 'accent', bg: 'heroTrack', min: 3 },
  { fg: 'brand', bg: 'surfaceHigh', min: 3 },
];
