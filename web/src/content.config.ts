import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

// Fuente única del texto legal: docs/legal/*.md (ruta relativa a la raíz del proyecto Astro, web/).
export const collections = {
  legal: defineCollection({ loader: glob({ pattern: '*.md', base: '../docs/legal' }) }),
};
