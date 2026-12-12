// Genera los iconos de la app (icono, adaptive icon, splash, favicon) y los logos de
// assets/brand a partir de assets/brand/logo-source.png, que es el logo original del usuario.
// No se redibuja nada: solo se recorta, se hace transparente el fondo y se escala.
// Requiere ImageMagick 7 (`magick`) instalado en el sistema. No es una dependencia de runtime:
// los PNG generados SE VERSIONAN en el repositorio, así que solo hay que volver a correr
// este script si cambia el logo fuente.
// Uso: node frontend/scripts/build-icons.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'assets');
const brand = join(assets, 'brand');
const source = join(brand, 'logo-source.png');
const BG = '#14291E';

mkdirSync(brand, { recursive: true });

const magick = (...args) => execFileSync('magick', ['-depth', '8', ...args], { stdio: 'inherit' });
const out = (name) => join(assets, name);

// Dibujo (brazo + bol) recortado de la fuente, con 24 px de margen del color de fondo.
const markBox = '445x459+289+204';
const markOpaque = (target) => magick(
  source, '-crop', markBox, '+repage',
  '-bordercolor', BG, '-border', '24', target,
);

const tmpMark = out('.tmp-mark.png');
markOpaque(tmpMark);

// Mismo dibujo con el fondo transparente (cualquier color parecido al fondo).
const tmpKeyed = out('.tmp-mark-keyed.png');
magick(tmpMark, '-alpha', 'set', '-fuzz', '18%', '-transparent', BG, tmpKeyed);

const square = (size, bg) => ['-size', `${size}x${size}`, `xc:${bg}`];

// 1. Icono principal: fondo sólido con el dibujo a 720 px de alto.
magick(...square(1024, BG), '(', tmpMark, '-resize', 'x720', ')', '-gravity', 'center', '-composite', out('icon.png'));

// 2. Fondo del adaptive icon.
magick(...square(1024, BG), out('android-icon-background.png'));

// 3. Primer plano del adaptive icon: dibujo transparente a 470 px de alto (dentro de la zona segura).
magick(...square(1024, 'none'), '(', tmpKeyed, '-resize', 'x470', ')', '-gravity', 'center', '-composite', out('android-icon-foreground.png'));

// 4. Icono monocromo: mismo trazado en blanco conservando el alfa.
const tmpFg = out('.tmp-fg.png');
magick(...square(1024, 'none'), '(', tmpKeyed, '-resize', 'x470', ')', '-gravity', 'center', '-composite', tmpFg);
magick(tmpFg, '-fill', 'white', '-colorize', '100', '-type', 'TrueColorAlpha', out('android-icon-monochrome.png'));

// 5. Splash: dibujo transparente a 640 px de alto.
magick(...square(1024, 'none'), '(', tmpKeyed, '-resize', 'x640', ')', '-gravity', 'center', '-composite', out('splash-icon.png'));

// 6. Favicon.
magick(out('icon.png'), '-resize', '96x96', out('favicon.png'));

// 7. Logos de marca. logo-mark: dibujo centrado con 12 % de margen a cada lado, 512x512.
magick(
  ...square(512, BG),
  '(', source, '-crop', markBox, '+repage', '-resize', 'x389', ')',
  '-gravity', 'center', '-composite', join(brand, 'logo-mark.png'),
);
// logo-full: dibujo + nombre, recortado al contenido más 48 px de margen.
magick(
  source, '-crop', '1024x680+0+170', '+repage',
  '-fuzz', '12%', '-trim', '+repage',
  '-bordercolor', BG, '-border', '48', join(brand, 'logo-full.png'),
);

for (const f of [tmpMark, tmpKeyed, tmpFg]) rmSync(f);
console.log('icons written');
