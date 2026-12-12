// Genera las fotos de ejercicios empaquetadas en la app (sin red) a partir de free-exercise-db.
// Fuente: https://github.com/yuhonas/free-exercise-db (dominio público, Unlicense).
// Requiere ImageMagick 7 (`magick`). No se ejecuta en el build: los WebP y exerciseImages.ts
// generados SE VERSIONAN; solo hay que volver a correrlo si cambia el mapeo.
// Uso: node frontend/scripts/build-exercise-images.mjs <directorio-del-clon-free-exercise-db>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceDir = process.argv[2];
if (!sourceDir) {
  console.error('Uso: node build-exercise-images.mjs <directorio-free-exercise-db>');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'assets', 'exercises');
const tsFile = join(root, 'src', 'features', 'training', 'exerciseImages.ts');
const map = JSON.parse(readFileSync(join(root, 'scripts', 'exercise-images.map.json'), 'utf8'));

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const entries = [];
for (const [id, sourceId] of Object.entries(map)) {
  if (!sourceId) continue;
  // Defensa: los ids solo pueden ser segmentos simples (nunca rutas).
  if (!/^[A-Za-z0-9_-]+$/.test(sourceId) || !/^[a-z0-9-]+$/.test(id)) throw new Error(`Id inválido: ${id} -> ${sourceId}`);
  const frame = (n) => resolve(sourceDir, 'exercises', sourceId, `${n}.jpg`);
  // Fotos completas: "360x>" solo reduce; WebP calidad 65, sin metadatos.
  for (const n of [0, 1]) {
    execFileSync('magick', [frame(n), '-auto-orient', '-resize', '360x>', '-strip', '-quality', '65', '-define', 'webp:method=6', join(outDir, `${id}-${n}.webp`)]);
  }
  // Miniatura cuadrada 112x112 (2x de 56 dp) del fotograma 0, recortada al centro.
  execFileSync('magick', [frame(0), '-auto-orient', '-resize', '112x112^', '-gravity', 'center', '-extent', '112x112', '-strip', '-quality', '60', '-define', 'webp:method=6', join(outDir, `${id}-t.webp`)]);
  entries.push(id);
}

const req = (name) => `require('../../../assets/exercises/${name}.webp')`;
const lines = entries.map((id) => `  '${id}': { frames: [${req(`${id}-0`)}, ${req(`${id}-1`)}], thumb: ${req(`${id}-t`)} },`);
writeFileSync(tsFile, `// ARCHIVO GENERADO por frontend/scripts/build-exercise-images.mjs: no editar a mano.
// Fotos: free-exercise-db (https://github.com/yuhonas/free-exercise-db), dominio público (Unlicense).
// Cada ejercicio tiene dos fotos (posición inicial y final) y una miniatura cuadrada. Metro exige require estáticos.
export const exerciseImages: Partial<Record<string, { frames: readonly [number, number]; thumb: number }>> = {
${lines.join('\n')}
};
`);

const bytes = readdirSync(outDir).reduce((sum, name) => sum + statSync(join(outDir, name)).size, 0);
console.log(`${entries.length} ejercicios, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
