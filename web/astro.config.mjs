import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { legalGuard } from './integrations/legal-guard.ts';

const SITE = 'https://strongerfitapp.cl';
// Solo las páginas públicas; /404 y cualquier otra quedan fuera.
// Al agregar una página pública nueva, súmala aquí y en PUBLIC de web/test/build.test.ts.
const PUBLIC_PATHS = new Set(['/', '/privacidad', '/terminos', '/eliminar-cuenta', '/contacto']);

// Sitio público estático. Ver docs/superpowers/specs/2026-12-05-website-design.md.
export default defineConfig({
  site: SITE,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  integrations: [
    react(),
    sitemap({ filter: (page) => PUBLIC_PATHS.has(new URL(page).pathname.replace(/(.)\/$/, '$1')) }),
    legalGuard(),
  ],
});
