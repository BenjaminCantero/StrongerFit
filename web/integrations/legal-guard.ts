import { readdir, readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

// Impide publicar borradores legales: corre dentro de `astro build`, así que también frena el
// build de producción en Vercel (los tests de Vitest no corren allí).
export type BuiltPage = { path: string; html: string };

export const DRAFT_MARKERS = ['[FECHA', '[REGIÓN', '[PLAZO', '[DEFINIR', '@gmail.com'];
export const LEGAL_PAGES = ['privacidad.html', 'terminos.html'];
export const MIN_LEGAL_TEXT = 500;

const mainText = (html: string) =>
  (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export function checkBuild(pages: BuiltPage[], opts: { allowDrafts: boolean }): string[] {
  const errors: string[] = [];
  if (!opts.allowDrafts) {
    for (const page of pages) {
      for (const marker of DRAFT_MARKERS) {
        if (page.html.includes(marker)) errors.push(`${page.path}: contiene "${marker}" (texto legal en borrador)`);
      }
    }
  }
  // Siempre: detecta una ruta rota a docs/legal que deje la página vacía.
  for (const name of LEGAL_PAGES) {
    const page = pages.find((p) => p.path === name);
    if (!page) errors.push(`${name}: no se generó`);
    else if (mainText(page.html).length < MIN_LEGAL_TEXT) errors.push(`${name}: menos de ${MIN_LEGAL_TEXT} caracteres de texto`);
  }
  return errors;
}

export function legalGuard(): AstroIntegration {
  return {
    name: 'strongerfit-legal-guard',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const root = fileURLToPath(dir);
        const files = (await readdir(root, { recursive: true })).filter((f) => f.endsWith('.html'));
        const pages = await Promise.all(files.map(async (f) => ({
          path: f.split(sep).join('/'), html: await readFile(join(root, f), 'utf8'),
        })));
        const errors = checkBuild(pages, { allowDrafts: process.env.ALLOW_LEGAL_DRAFTS === '1' });
        if (errors.length) throw new Error(`legal-guard: el build no se puede publicar\n${errors.join('\n')}`);
      },
    },
  };
}
