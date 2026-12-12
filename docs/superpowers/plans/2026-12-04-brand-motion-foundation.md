# Brand and Motion Foundation Implementation Plan (phases 1–3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the new AC2 identity (tokens, fonts, hero variants), the apple-bicep logo with all icon assets, and a reusable motion module wired into the base components.

**Architecture:** Token values change but their names stay the same, so all 249 `colors.*` uses and the Tailwind config (which reads `tokens.json`) restyle themselves. Pure, testable logic (contrast maths, stagger delays, count-up interpolation) lives in `.ts` files with Vitest tests in a node environment. React Native components are verified through typecheck, lint, the export build, and a device review. Motion uses Reanimated 4, which is already installed.

**Tech Stack:** Expo SDK 58, React Native 0.88, Reanimated 4.7, react-native-svg 15, `@expo-google-fonts`, Vitest, `rsvg-convert` (system tool, used only to generate icons).

**Spec:** `docs/superpowers/specs/2026-12-04-brand-motion-design.md`

Phases 4–6 (applying the design to each screen) get their own plan once this foundation lands.

## Global Constraints

- Install packages with `npx expo install <pkg>` from `frontend/`. Never use `npm install <pkg>` directly.
- Keep every existing key in `tokens.json` and `fontFamily` (`body`, `medium`, `bold`, `heading`).
- Lime (`accent` `#C6F432`) is never used as text on a light background.
- Every declared text/background pair meets WCAG AA: at least 4.5:1, or 3:1 for pairs marked large or UI.
- Motion durations are `fast 150`, `base 250`, and `slow 350` ms. Stagger steps are 40 ms, and at most 8 items animate.
- When reduce motion is on, there is no movement: entrances appear instantly, fills jump to their value, and celebrations show only a static badge.
- Code comments are in Spanish, as in the rest of `frontend/src`. Commit messages are in English and follow Conventional Commits.
- Run all verification from the repo root `/home/beeinx/Escritorio/github/StrongerFit`:
  - `npm run check`
  - `cd frontend && npm run export`, then from the root `npm run scan:bundle`
- No EAS builds, no push.

---

### Task 1: AC2 tokens and contrast test

**Files:**
- Modify: `frontend/src/theme/tokens.json`
- Create: `frontend/src/theme/contrast.ts`
- Test: `frontend/src/theme/contrast.test.ts`

**Interfaces:**
- Produces: `contrastRatio(a: string, b: string): number` and `CONTRAST_PAIRS: ReadonlyArray<{ fg: keyof typeof colors; bg: keyof typeof colors; min: number }>`. It also adds the color tokens `hero`, `heroText`, `heroTrack`, `accent`, `data`, and `dataSoft`.

- [ ] **Step 1: Write the failing test** at `frontend/src/theme/contrast.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import tokens from './tokens.json';
import { CONTRAST_PAIRS, contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });
});

describe('AC2 palette', () => {
  it.each(CONTRAST_PAIRS)('$fg on $bg meets $min:1', ({ fg, bg, min }) => {
    const colors = tokens.colors as Record<string, string>;
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(min);
  });

  it('declares the new AC2 tokens', () => {
    expect(tokens.colors).toMatchObject({
      hero: '#0F2A1E', heroText: '#F2F7EE', heroTrack: '#24473A',
      accent: '#C6F432', data: '#2D4BF0', dataSoft: '#DCE3FF',
    });
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run frontend/src/theme/contrast.test.ts`
Expected: FAIL with `Cannot find module './contrast'`.

- [ ] **Step 3: Implement `frontend/src/theme/contrast.ts`**

```ts
import tokens from './tokens.json';

type ColorToken = keyof typeof tokens.colors;

// Luminancia relativa WCAG 2.x de un color #RRGGBB.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Pares texto/fondo que usa la app. 4.5 = texto normal; 3 = texto grande o piezas de UI.
// La lima (accent) nunca va como texto sobre fondo claro: solo sobre hero o como relleno con ink.
export const CONTRAST_PAIRS: ReadonlyArray<{ fg: ColorToken; bg: ColorToken; min: number }> = [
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
```

- [ ] **Step 4: Replace the `colors` block in `frontend/src/theme/tokens.json`**, leaving `spacing`, `radius`, and `layout` unchanged:

```json
  "colors": {
    "canvas": "#F4F6F3",
    "surface": "#EAEFEB",
    "surfaceLow": "#F0F3F0",
    "surfaceHigh": "#DDE5DF",
    "white": "#FFFFFF",
    "ink": "#0F2A1E",
    "muted": "#55655C",
    "brand": "#1F6B47",
    "brandText": "#1A5C3D",
    "brandStrong": "#0F2A1E",
    "brandSoft": "#DCEBDF",
    "brandMedium": "#B9D4C1",
    "line": "#C9D3CC",
    "sand": "#EEF1EC",
    "gold": "#705C30",
    "goldSoft": "#F8E0A8",
    "goldBar": "#B99A56",
    "error": "#B83230",
    "scrim": "#0F2A1E66",
    "hero": "#0F2A1E",
    "heroText": "#F2F7EE",
    "heroTrack": "#24473A",
    "accent": "#C6F432",
    "data": "#2D4BF0",
    "dataSoft": "#DCE3FF"
  },
```

- [ ] **Step 5: Run the test and confirm it passes**

Run: `npx vitest run frontend/src/theme/contrast.test.ts`
Expected: PASS. If a pair fails, darken the foreground token by about 5% lightness and run it again. Never relax `min`.

- [ ] **Step 6: Run the full check, then commit**

Run: `npm run check`. Expected: exit 0.

```bash
git add frontend/src/theme/tokens.json frontend/src/theme/contrast.ts frontend/src/theme/contrast.test.ts
git commit -m "feat(theme): switch to AC2 palette with contrast-checked tokens"
```

---

### Task 2: Fonts, text styles, and the hero and accent variants

**Files:**
- Modify: `frontend/package.json` (via `expo install`)
- Modify: `frontend/src/theme/fonts.ts`
- Modify: `frontend/src/theme/index.ts`
- Modify: `frontend/src/components/ui/AppText.tsx`
- Modify: `frontend/src/components/ui/Card.tsx`
- Modify: `frontend/src/components/ui/AppButton.tsx`

**Interfaces:**
- Consumes: the tokens `hero`, `heroText`, and `accent` from Task 1.
- Produces:
  - `Card` `tone?: 'default' | 'low' | 'hero'`
  - `AppButton` `variant` gains `'accent'`
  - `AppText` `tone` gains `'hero'` (uses `heroText`) and `'accent'`

- [ ] **Step 1: Install the fonts and remove the old ones**

```bash
cd frontend && npx expo install @expo-google-fonts/barlow-condensed @expo-google-fonts/space-grotesk && npm uninstall @expo-google-fonts/literata @expo-google-fonts/nunito-sans
```

Confirm the export paths exist: `ls ../node_modules/@expo-google-fonts/barlow-condensed/800ExtraBold ../node_modules/@expo-google-fonts/space-grotesk/{400Regular,500Medium,700Bold}`. Also confirm the `license` field of each package is OFL-1.1 or MIT. If it is not, stop and report.

- [ ] **Step 2: Rewrite `frontend/src/theme/fonts.ts`**

```ts
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { SpaceGrotesk_400Regular } from '@expo-google-fonts/space-grotesk/400Regular';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';

// Assets empaquetados: las fuentes no dependen de una petición a Google Fonts.
export const appFonts = {
  BarlowCondensedExtraBold: BarlowCondensed_800ExtraBold,
  SpaceGroteskRegular: SpaceGrotesk_400Regular,
  SpaceGroteskMedium: SpaceGrotesk_500Medium,
  SpaceGroteskBold: SpaceGrotesk_700Bold,
};
```

- [ ] **Step 3: Update `fontFamily` in `frontend/src/theme/index.ts`**

```ts
export const fontFamily = {
  body: 'SpaceGroteskRegular',
  medium: 'SpaceGroteskMedium',
  bold: 'SpaceGroteskBold',
  heading: 'BarlowCondensedExtraBold',
} as const;
```

- [ ] **Step 4: Retune `AppText`.** A condensed face needs a larger size to keep the same visual weight. Replace `styles` and `tones` in `frontend/src/components/ui/AppText.tsx`, and widen the `tone` union to `'default' | 'muted' | 'brand' | 'white' | 'hero' | 'accent'`:

```ts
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
  accent: { color: colors.accent },
});
```

- [ ] **Step 5: Add a hero tone to `Card`** in `frontend/src/components/ui/Card.tsx`

```tsx
export function Card({ tone = 'default', style, ...props }: ViewProps & { tone?: 'default' | 'low' | 'hero' }) {
  return <View {...props} style={[styles.base, tone === 'low' && styles.low, tone === 'hero' && styles.hero, style]} />;
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.lg },
  low: { backgroundColor: colors.surfaceLow },
  // Tarjeta protagonista oscura (AC2): texto con AppText tone="hero", acentos en lima.
  hero: { backgroundColor: colors.hero },
});
```

- [ ] **Step 6: Add an accent variant to `AppButton`** in `frontend/src/components/ui/AppButton.tsx`:
  - Widen `variant` to `'primary' | 'secondary' | 'danger' | 'ghost' | 'accent'`.
  - Change the foreground line to:

```ts
  const foreground = variant === 'primary' ? colors.white : variant === 'accent' ? colors.ink
    : variant === 'danger' ? colors.error : colors.muted;
```

  - Add `accent: { backgroundColor: colors.accent },` to `styles`, just after `primary`.

- [ ] **Step 7: Verify and commit**

Run: `npm run check`. Then run `cd frontend && npm run export` and, from the root, `npm run scan:bundle`. Expected: all pass, and `grep -rn "Nunito\|Literata" frontend/src` prints nothing.

```bash
git add frontend/package.json package-lock.json frontend/src/theme frontend/src/components/ui/AppText.tsx frontend/src/components/ui/Card.tsx frontend/src/components/ui/AppButton.tsx
git commit -m "feat(theme): condensed headings, Space Grotesk body, hero and accent variants"
```

---

### Task 3: Apple-bicep logo, icon assets, and the `<Logo />` component

**Owner: the lead.** The artwork is a creative decision: the lead draws it and iterates on rendered previews. Delegate only Steps 3–6.

**Files:**
- Create: `frontend/assets/brand/logo-mark.svg` (mark only, transparent, viewBox `0 0 1024 1024`)
- Create: `frontend/scripts/build-icons.mjs`
- Regenerate:
  - `frontend/assets/icon.png`
  - `android-icon-foreground.png`, `android-icon-background.png` and `android-icon-monochrome.png`
  - `splash-icon.png`
  - `favicon.png`
- Modify: `frontend/app.config.ts`
- Create: `frontend/src/components/Logo.tsx`

**Interfaces:**
- Produces: `<Logo size?: number; variant?: 'mark' | 'badge' />`. `mark` draws only the drawing, and `badge` adds the dark rounded square. The default size is 64.

- [ ] **Step 1: Draw `logo-mark.svg`** using the user's reference (a flexed arm whose bicep is an apple, with the fist raising a tilted dumbbell).
  - Flat fills only: arm `#F2F7EE`, apple and dumbbell `#C6F432`, leaf and stem `#5E8F6E`, and a `#0F2A1E` cut line between the apple and the arm.
  - No gradients, no strokes thinner than 24 units, and no text.
  - The whole drawing fits inside the centred circle of radius 340 (the 66% adaptive-icon safe zone).

- [ ] **Step 2: Review the render at real size.**

```bash
rsvg-convert -w 48 -h 48 -b '#0F2A1E' frontend/assets/brand/logo-mark.svg -o /tmp/claude-1000/-home-beeinx-Escritorio-github-StrongerFit/9bdee18a-b716-4b5b-bf3b-208ec44720d2/scratchpad/logo48.png
```

Acceptance: at 48 px you can still tell an arm, an apple, and a dumbbell apart. Show the 48 px and 512 px renders to the user and get approval before going on.

- [ ] **Step 3: Write `frontend/scripts/build-icons.mjs`**

```js
// Genera los iconos de la app desde assets/brand/logo-mark.svg con rsvg-convert (herramienta del sistema).
// Los PNG resultantes se versionan: ni los builds ni la CI necesitan rsvg-convert.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const mark = readFileSync(join(root, 'assets/brand/logo-mark.svg'), 'utf8');
const inner = mark.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const HERO = '#0F2A1E';
const tmp = mkdtempSync(join(tmpdir(), 'sf-icons-'));

// Compone el dibujo escalado y centrado sobre un fondo opcional.
function svg({ scale = 1, background, radius = 0, monochrome = false }) {
  const offset = (1024 * (1 - scale)) / 2;
  const body = monochrome ? inner.replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#FFFFFF"') : inner;
  const bg = background ? `<rect width="1024" height="1024" rx="${radius}" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${bg}<g transform="translate(${offset} ${offset}) scale(${scale})">${body}</g></svg>`;
}

function render(name, source, size) {
  const file = join(tmp, `${name}.svg`);
  writeFileSync(file, source);
  execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), file, '-o', join(root, 'assets', name)]);
}

render('icon.png', svg({ background: HERO }), 1024);
render('android-icon-foreground.png', svg({ scale: 0.66 }), 1024);
render('android-icon-background.png', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${HERO}"/></svg>`, 1024);
render('android-icon-monochrome.png', svg({ scale: 0.66, monochrome: true }), 1024);
render('splash-icon.png', svg({ scale: 0.8 }), 1024);
render('favicon.png', svg({ background: HERO, radius: 220 }), 96);
console.log('icons written to assets/');
```

In the monochrome variant the `#0F2A1E` cut line would also turn white. Draw cut lines as gaps, never as dark fills, so that the monochrome mask stays readable.

- [ ] **Step 4: Run it**

Run: `node frontend/scripts/build-icons.mjs`. Expected: `icons written to assets/`, and `file frontend/assets/*.png` shows the sizes above.

- [ ] **Step 5: Point `frontend/app.config.ts` at the assets.** Inside `config`, add `icon: './assets/icon.png',` after `orientation`. Extend `android` and `web`:

```ts
  android: {
    package: variantConfig.id, allowBackup: false,
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#0F2A1E',
    },
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
```

Add this to `plugins` after `'expo-router'`:

```ts
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 200, backgroundColor: '#0F2A1E' }],
```

If `expo-splash-screen` is not in `frontend/package.json`, run `npx expo install expo-splash-screen` first. Check the plugin options against https://docs.expo.dev/versions/v58.0.0/sdk/splash-screen/ before committing.

- [ ] **Step 6: Create `frontend/src/components/Logo.tsx`.** Copy the inner SVG elements of `logo-mark.svg` into react-native-svg elements: `Path`, `Circle`, and `Rect`, keeping the same coordinates and fills.

```tsx
import Svg, { Rect, G } from 'react-native-svg';
import { colors } from '../theme';

// Logo de StrongerFit (bíceps manzana). Fuente: assets/brand/logo-mark.svg; mantener ambos iguales.
export function Logo({ size = 64, variant = 'badge' }: { size?: number; variant?: 'mark' | 'badge' }) {
  const scale = variant === 'badge' ? 0.78 : 1;
  const offset = (1024 * (1 - scale)) / 2;
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityRole="image" accessibilityLabel="StrongerFit">
      {variant === 'badge' && <Rect width={1024} height={1024} rx={230} fill={colors.hero} />}
      <G transform={`translate(${offset} ${offset}) scale(${scale})`}>
        {/* elementos copiados de logo-mark.svg */}
      </G>
    </Svg>
  );
}
```

Replace the comment line with the converted elements. That is the only content that goes there.

- [ ] **Step 7: Verify and commit**

Run: `npm run check`. Then run `cd frontend && npx expo config --type public | grep -n "icon\|splash"`. That shows the new paths. Finally run `npm run export` and, from the root, `npm run scan:bundle`.

```bash
git add frontend/assets frontend/scripts/build-icons.mjs frontend/app.config.ts frontend/src/components/Logo.tsx frontend/package.json package-lock.json
git commit -m "feat(brand): apple-bicep logo with generated app icons and splash"
```

---

### Task 4: Motion tokens and pure helpers

**Files:**
- Create: `frontend/src/motion/tokens.ts`
- Create: `frontend/src/motion/math.ts`
- Test: `frontend/src/motion/math.test.ts`

**Interfaces:**
- Produces:
  - `duration: { fast: 150; base: 250; slow: 350 }`
  - `spring: { damping: number; stiffness: number; mass: number }`
  - `PRESS_SCALE = 0.97`
  - `STAGGER_STEP = 40`
  - `STAGGER_MAX = 8`
  - `staggerDelay(index: number): number | null` (`null` means appear without animation)
  - `easeOutCubic(t: number): number`
  - `countAt(from: number, to: number, t: number, decimals?: number): number`

- [ ] **Step 1: Write the failing test** at `frontend/src/motion/math.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { countAt, easeOutCubic, staggerDelay } from './math';
import { STAGGER_MAX, STAGGER_STEP } from './tokens';

describe('staggerDelay', () => {
  it('spaces items by the stagger step', () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(3)).toBe(3 * STAGGER_STEP);
  });
  it('stops animating after the cap', () => {
    expect(staggerDelay(STAGGER_MAX - 1)).toBe((STAGGER_MAX - 1) * STAGGER_STEP);
    expect(staggerDelay(STAGGER_MAX)).toBeNull();
    expect(staggerDelay(-1)).toBeNull();
  });
});

describe('easeOutCubic', () => {
  it('clamps and eases', () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 5);
  });
});

describe('countAt', () => {
  it('interpolates with easing and rounding', () => {
    expect(countAt(0, 100, 0)).toBe(0);
    expect(countAt(0, 100, 1)).toBe(100);
    expect(countAt(0, 100, 0.5)).toBe(88);
    expect(countAt(60, 62.5, 1, 1)).toBe(62.5);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run frontend/src/motion/math.test.ts`
Expected: FAIL with `Cannot find module './math'`.

- [ ] **Step 3: Implement `frontend/src/motion/tokens.ts`**

```ts
// Movimiento "vivo pero ágil": duraciones cortas y un solo resorte para toda la app.
export const duration = { fast: 150, base: 250, slow: 350 } as const;
export const spring = { damping: 18, stiffness: 260, mass: 0.6 } as const;
export const PRESS_SCALE = 0.97;
export const STAGGER_STEP = 40;
export const STAGGER_MAX = 8;
export const ENTER_OFFSET = 8;
```

- [ ] **Step 4: Implement `frontend/src/motion/math.ts`**

```ts
import { STAGGER_MAX, STAGGER_STEP } from './tokens';

// Retardo de entrada escalonada; null = el elemento aparece sin animación (más allá del tope).
export function staggerDelay(index: number): number | null {
  if (index < 0 || index >= STAGGER_MAX) return null;
  return index * STAGGER_STEP;
}

export function easeOutCubic(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

// Valor de un contador animado en el instante t (0–1).
export function countAt(from: number, to: number, t: number, decimals = 0) {
  const factor = 10 ** decimals;
  return Math.round((from + (to - from) * easeOutCubic(t)) * factor) / factor;
}
```

- [ ] **Step 5: Run the test and confirm it passes**

Run: `npx vitest run frontend/src/motion/math.test.ts`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/motion
git commit -m "feat(motion): add motion tokens and stagger and count-up helpers"
```

---

### Task 5: Motion primitives wired into the base components

**Files:**
- Modify: `frontend/src/components/ui/AppPressable.tsx`
- Modify: `frontend/src/components/ui/ProgressBar.tsx`
- Create: `frontend/src/motion/EnterView.tsx`
- Create: `frontend/src/motion/CountUp.tsx`
- Create: `frontend/src/motion/index.ts`

**Interfaces:**
- Consumes: everything from Task 4.
- Produces:
  - `AppPressable` gains an optional `pressScale?: number | false`. The default is `PRESS_SCALE`, and `false` disables the scale.
  - `<EnterView index={number} style? children />`
  - `<CountUp value={number} decimals?={number} suffix?={string} variant?={AppText variant} tone?={AppText tone} />`
  - `motion/index.ts` re-exports `duration`, `spring`, `EnterView`, `CountUp`, `staggerDelay`, and `useReducedMotion` (from `react-native-reanimated`).

Before writing code, read the Reanimated 4.7 API in `node_modules/react-native-reanimated/lib/typescript`. Confirm the exports `useReducedMotion`, `FadeInDown`, `withSpring`, `withTiming`, `useSharedValue`, `useAnimatedStyle`, and `createAnimatedComponent`. If a name differs, adapt the code below and report it.

- [ ] **Step 1: Rewrite `AppPressable`.** It keeps the NativeWind bypass, resolves function styles itself (Reanimated components accept only static or animated styles), and scales on press.

```tsx
import { useState, type ComponentProps } from 'react';
import { Pressable, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { PRESS_SCALE, spring } from '../../motion/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<ComponentProps<typeof Pressable>, 'className'> & { pressScale?: number | false };

// Los estilos con callback de pressed se resuelven aquí: NativeWind los descartaría y
// Reanimated no los acepta. cssInterop={false} mantiene el bypass de NativeWind.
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
    onPressIn={(event) => { setPressed(true); if (active) scale.value = withSpring(pressScale, spring); onPressIn?.(event); }}
    onPressOut={(event) => { setPressed(false); if (active) scale.value = withSpring(1, spring); onPressOut?.(event); }}
    style={[resolved as StyleProp<ViewStyle>, active && animated]} />;
}
```

In `frontend/src/components/ui/AppDialog.tsx`, pass `pressScale={false}` to the full-screen backdrop `AppPressable`.

- [ ] **Step 2: Animate `ProgressBar`.** Only the fill animates, on the UI thread. It jumps when reduce motion is on.

```tsx
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, radius } from '../../theme';
import { duration } from '../../motion/tokens';

export function ProgressBar({ value, target, label, color = colors.brand, trackColor = colors.surfaceHigh }: {
  value: number; target: number; label: string; color?: string; trackColor?: string;
}) {
  const ratio = target > 0 ? Math.max(0, Math.min(1, value / target)) : 0;
  const reduced = useReducedMotion();
  const fill = useSharedValue(reduced ? ratio : 0);
  useEffect(() => { fill.value = reduced ? ratio : withTiming(ratio, { duration: duration.slow }); }, [ratio, reduced, fill]);
  const animated = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100), text: `${value} de ${target}` }}
      style={[styles.track, { backgroundColor: trackColor }]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, animated]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 7, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
```

- [ ] **Step 3: Create `frontend/src/motion/EnterView.tsx`**

```tsx
import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { staggerDelay } from './math';
import { duration, ENTER_OFFSET } from './tokens';

// Entrada escalonada de tarjetas y filas: sube 8 px y aparece. Más allá del tope, o con
// "reducir movimiento", el elemento se muestra sin animar.
export function EnterView({ index, style, children }: PropsWithChildren<{ index: number; style?: StyleProp<ViewStyle> }>) {
  const reduced = useReducedMotion();
  const delay = staggerDelay(index);
  const entering = reduced || delay === null ? undefined
    : FadeInDown.duration(duration.base).delay(delay).withInitialValues({ opacity: 0, transform: [{ translateY: ENTER_OFFSET }] });
  return <Animated.View entering={entering} style={style}>{children}</Animated.View>;
}
```

- [ ] **Step 4: Create `frontend/src/motion/CountUp.tsx`**

```tsx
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
      setShown(countAt(origin, value, t, decimals));
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    });
    return () => cancelAnimationFrame(frame);
  }, [value, decimals, reduced]);

  const label = `${value.toFixed(decimals)}${suffix}`;
  return <AppText {...text} accessibilityLabel={label} style={[{ fontVariant: ['tabular-nums'] }, text.style]}>
    {shown.toFixed(decimals)}{suffix}
  </AppText>;
}
```

- [ ] **Step 5: Create `frontend/src/motion/index.ts`**

```ts
export { useReducedMotion } from 'react-native-reanimated';
export { CountUp } from './CountUp';
export { EnterView } from './EnterView';
export { countAt, staggerDelay } from './math';
export { duration, spring } from './tokens';
```

- [ ] **Step 6: Verify and commit**

Run: `npm run check`. Then run `cd frontend && npm run export` and, from the root, `npm run scan:bundle`. Expected: all pass. Every one of the 172 `AppPressable` uses still typechecks.

```bash
git add frontend/src/motion frontend/src/components/ui/AppPressable.tsx frontend/src/components/ui/ProgressBar.tsx frontend/src/components/ui/AppDialog.tsx
git commit -m "feat(motion): press scale, animated progress, staggered entrances and count-ups"
```

---

### Task 6: `Celebrate` burst

**Files:**
- Create: `frontend/src/motion/sparks.ts`
- Test: `frontend/src/motion/sparks.test.ts`
- Create: `frontend/src/motion/Celebrate.tsx`
- Modify: `frontend/src/motion/index.ts`

**Interfaces:**
- Produces:
  - `sparkVectors(count: number, distance: number): Array<{ x: number; y: number }>`, evenly spread around a circle starting at the top.
  - `<Celebrate trigger={number} size?={number} />`: every time `trigger` changes (and is not 0), it plays a lime pulse with 8 sparks over 350 ms. With reduce motion on, it shows a static lime check badge for 1 s. It renders absolutely positioned, centred over its parent, with `pointerEvents="none"`.

- [ ] **Step 1: Write the failing test** at `frontend/src/motion/sparks.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { sparkVectors } from './sparks';

describe('sparkVectors', () => {
  it('spreads sparks evenly from the top', () => {
    const v = sparkVectors(4, 10);
    expect(v).toHaveLength(4);
    expect(v[0].x).toBeCloseTo(0, 5); expect(v[0].y).toBeCloseTo(-10, 5);
    expect(v[1].x).toBeCloseTo(10, 5); expect(v[1].y).toBeCloseTo(0, 5);
  });
  it('returns nothing for zero sparks', () => {
    expect(sparkVectors(0, 10)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `npx vitest run frontend/src/motion/sparks.test.ts`. Expected: FAIL with `Cannot find module './sparks'`.

- [ ] **Step 3: Implement `frontend/src/motion/sparks.ts`**

```ts
// Direcciones de las chispas de una celebración, repartidas en círculo desde arriba.
export function sparkVectors(count: number, distance: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
  });
}
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `npx vitest run frontend/src/motion/sparks.test.ts`. Expected: PASS.

- [ ] **Step 5: Implement `frontend/src/motion/Celebrate.tsx`**

```tsx
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { colors } from '../theme';
import { sparkVectors } from './sparks';
import { duration } from './tokens';

const SPARKS = sparkVectors(8, 1);

function Spark({ x, y, progress, reach }: { x: number; y: number; progress: SharedValue<number>; reach: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateX: x * reach * progress.value }, { translateY: y * reach * progress.value }, { scale: 1 - progress.value * 0.5 }],
  }));
  return <Animated.View style={[styles.spark, style]} />;
}

// Celebración breve (serie completada, meta de proteína, récord). Cambia `trigger` para dispararla.
export function Celebrate({ trigger, size = 96 }: { trigger: number; size?: number }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(1);
  const [badge, setBadge] = useState(false);
  const ring = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - progress.value), transform: [{ scale: 0.4 + progress.value * 0.8 }] }));

  useEffect(() => {
    if (!trigger) return;
    if (reduced) {
      setBadge(true);
      const id = setTimeout(() => setBadge(false), 1000);
      return () => clearTimeout(id);
    }
    progress.value = 0;
    progress.value = withTiming(1, { duration: duration.slow });
  }, [trigger, reduced, progress]);

  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
    {reduced ? badge && <View style={styles.badge}><Ionicons name="checkmark" size={20} color={colors.ink} /></View>
      : <View style={{ width: size, height: size }}>
        <Animated.View style={[styles.ring, { borderRadius: size / 2 }, ring]} />
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          {SPARKS.map((s, i) => <Spark key={i} x={s.x} y={s.y} progress={progress} reach={size / 2} />)}
        </View>
      </View>}
  </View>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  ring: { ...StyleSheet.absoluteFillObject, borderWidth: 4, borderColor: colors.accent },
  spark: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  badge: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
```

- [ ] **Step 6: Export it.** Add `export { Celebrate } from './Celebrate';` to `frontend/src/motion/index.ts`.

- [ ] **Step 7: Verify and commit**

Run: `npm run check`. Then run `cd frontend && npm run export` and, from the root, `npm run scan:bundle`. Expected: all pass.

```bash
git add frontend/src/motion
git commit -m "feat(motion): add Celebrate burst with reduced-motion badge"
```

---

## After the plan

- Device review: the user installs a new build (only when they ask for one) and checks fonts, colours, logo and icon, press feedback, and progress fills.
- Then write `docs/superpowers/plans/<date>-brand-motion-screens.md` for phases 4–6: Home/Training, Nutrition/Progress, and Welcome/Account/Onboarding.
