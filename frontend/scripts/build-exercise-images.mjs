// Genera las fotos de ejercicios empaquetadas en la app (sin red) a partir de free-exercise-db.
// Fuente: https://github.com/yuhonas/free-exercise-db (dominio público, Unlicense).
// Requiere ImageMagick 7 (`magick`). No se ejecuta en el build: los JPG y exerciseImages.ts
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
  for (const frame of [0, 1]) {
    const input = resolve(sourceDir, 'exercises', sourceId, `${frame}.jpg`);
    // "360x>" solo reduce; calidad 70, sin metadatos, progresivo.
    execFileSync('magick', [input, '-auto-orient', '-resize', '360x>', '-strip', '-interlace', 'JPEG', '-quality', '70', join(outDir, `${id}-${frame}.jpg`)]);
  }
  entries.push(id);
}

const lines = entries.map((id) => `  '${id}': [require('../../../assets/exercises/${id}-0.jpg'), require('../../../assets/exercises/${id}-1.jpg')],`);
writeFileSync(tsFile, `// ARCHIVO GENERADO por frontend/scripts/build-exercise-images.mjs: no editar a mano.
// Fotos: free-exercise-db (https://github.com/yuhonas/free-exercise-db), dominio público (Unlicense).
// Cada ejercicio tiene dos fotos: posición inicial y final. Metro exige require estáticos.
export const exerciseImages: Partial<Record<string, readonly [number, number]>> = {
${lines.join('\n')}
};
`);

const bytes = readdirSync(outDir).reduce((sum, name) => sum + statSync(join(outDir, name)).size, 0);
console.log(`${entries.length} ejercicios, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
