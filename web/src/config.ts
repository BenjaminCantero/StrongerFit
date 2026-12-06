// Constantes públicas del sitio. Las PUBLIC_* se definen en Vercel (ver docs/operations/web.md).
export const SITE_URL = 'https://strongerfitapp.cl';
export const CONTACT_EMAIL = 'contacto@strongerfitapp.cl';
// Vacío = la app aún no está publicada: el botón muestra "Próximamente".
export const PLAY_URL = import.meta.env.PUBLIC_PLAY_URL ?? '';
export const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? '';
export const API_URL = import.meta.env.PUBLIC_API_URL ?? '';

// Crédito del pie de página.
export const AUTHOR = {
  name: 'Benjamin Cantero',
  url: 'https://mi-portafolio-gilt-six.vercel.app/',
  studio: 'Cosmo Software',
  studioUrl: 'https://portafolioweb-inky.vercel.app/',
} as const;

export const NAV = [
  { href: '/#que-es', label: 'Qué es' },
  { href: '/#funciones', label: 'Funciones' },
  { href: '/#capturas', label: 'Capturas' },
  { href: '/#preguntas', label: 'Preguntas' },
] as const;
