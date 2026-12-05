import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Revisa el sitio ya compilado. Requiere antes: ALLOW_LEGAL_DRAFTS=1 npm run build -w @strongerfit/web
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const vercelJson = fileURLToPath(new URL('../vercel.json', import.meta.url));
const built = existsSync(join(dist, 'index.html'));
if (!built && process.env.CI) throw new Error('web/dist no existe en CI: compila el sitio antes de las pruebas.');
if (!built) console.warn('web/dist no existe: se omiten las pruebas de build. Ejecuta `ALLOW_LEGAL_DRAFTS=1 npm run build -w @strongerfit/web`.');

const PAGES = ['index.html', 'privacidad.html', 'terminos.html', 'eliminar-cuenta.html', 'contacto.html', '404.html'];
const PUBLIC = ['index.html', 'privacidad.html', 'terminos.html', 'eliminar-cuenta.html', 'contacto.html'];
const read = (file: string) => readFileSync(join(dist, file), 'utf8');
const htmlFiles = () => readdirSync(dist).filter((f) => f.endsWith('.html'));
const ids = (html: string) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

// '/privacidad' → privacidad.html; '/' → index.html; '/_astro/x.css' → el archivo tal cual.
function target(path: string) {
  if (path === '/') return 'index.html';
  const clean = path.replace(/^\//, '');
  return existsSync(join(dist, clean)) ? clean : `${clean}.html`;
}

describe.skipIf(!built)('build del sitio (web/dist)', () => {
  it('genera todas las páginas', () => {
    for (const page of PAGES) expect(existsSync(join(dist, page)), page).toBe(true);
  });

  it('404 no se indexa y no tiene canónica', () => {
    const html = read('404.html');
    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).not.toContain('rel="canonical"');
  });

  it.each(PUBLIC)('%s: idioma, título, descripción y canónica', (page) => {
    const html = read(page);
    expect(html).toContain('<html lang="es-CL"');
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    expect(canonical).toMatch(/^https:\/\/strongerfitapp\.cl\//);
    if (page !== 'index.html') expect(canonical).not.toMatch(/\/$/);
  });

  it('títulos únicos en las páginas públicas', () => {
    const titles = PUBLIC.map((p) => read(p).match(/<title>([^<]+)<\/title>/)?.[1]);
    expect(new Set(titles).size).toBe(PUBLIC.length);
  });

  it('el sitemap lista exactamente las cinco páginas públicas', () => {
    const locs = [...readFileSync(join(dist, 'sitemap-0.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((m) => new URL(m[1]!).pathname.replace(/(.)\/$/, '$1')).sort();
    expect(locs).toEqual(['/', '/contacto', '/eliminar-cuenta', '/privacidad', '/terminos']);
  });

  it('todos los enlaces internos llevan a un archivo o ancla existente', () => {
    const problems: string[] = [];
    for (const file of htmlFiles()) {
      const html = read(file);
      for (const [, href] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
        if (!href || /^(https?:|mailto:|data:)/.test(href)) continue;
        const [path, hash] = href.split('#');
        const page = path ? target(path) : file;
        if (!existsSync(join(dist, page))) { problems.push(`${file}: ${href} (no existe ${page})`); continue; }
        if (hash && page.endsWith('.html') && !ids(read(page)).has(hash)) problems.push(`${file}: ${href} (falta #${hash})`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('toda imagen tiene alt no vacío', () => {
    for (const file of htmlFiles()) {
      for (const [tag] of read(file).matchAll(/<img\b[^>]*>/g)) expect(tag, `${file}: ${tag}`).toMatch(/\salt="[^"]+"/);
    }
  });

  it('solo /eliminar-cuenta carga JavaScript', () => {
    const withScript = htmlFiles().filter((f) => /<script\b/.test(read(f)));
    expect(withScript).toEqual(['eliminar-cuenta.html']);
  });

  it('ningún HTML usa atributos style en línea (la CSP no los permite)', () => {
    for (const file of htmlFiles()) expect(read(file), file).not.toMatch(/\sstyle="/);
  });

  it.skipIf(!existsSync(vercelJson))('la CSP de vercel.json incluye el hash de cada script y estilo en línea', () => {
    const config = JSON.parse(readFileSync(vercelJson, 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] };
    const csp = config.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    const missing: string[] = [];
    for (const file of htmlFiles()) {
      const html = read(file);
      const inline = [
        ...[...html.matchAll(/<script\b(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]!),
        ...[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]!),
      ];
      for (const body of inline) {
        const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
        if (!csp.includes(hash)) missing.push(`${file}: ${hash}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
