import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Sitio público estático. Ver docs/superpowers/specs/2026-12-05-website-design.md.
export default defineConfig({
  site: 'https://strongerfitapp.cl',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  integrations: [react()],
});
