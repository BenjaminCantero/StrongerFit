// Imprime los hashes CSP de cada <script> y <style> en línea de web/dist.
// Uso: node web/scripts/csp-hashes.mjs   (después de compilar)
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const scripts = new Set();
const styles = new Set();
const hash = (body) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
for (const file of readdirSync(dist).filter((f) => f.endsWith('.html'))) {
  const html = readFileSync(join(dist, file), 'utf8');
  for (const m of html.matchAll(/<script\b(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) scripts.add(hash(m[1]));
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) styles.add(hash(m[1]));
}
console.log(`script-src: ${[...scripts].join(' ') || '(ninguno)'}`);
console.log(`style-src: ${[...styles].join(' ') || '(ninguno)'}`);
