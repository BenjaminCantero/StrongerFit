# Public website strongerfitapp.cl

Date: 2026-12-05
Status: approved in brainstorming

## Problem

Publishing StrongerFit on Google Play needs public web pages that do not exist today:

- A privacy policy at a public URL. It is mandatory because the app handles health data.
- A web page where a person can ask to delete their account and data without the app
  installed. It is mandatory for apps that create accounts.
- A contact email and a site to link from the store listing.

The legal texts exist as drafts in `docs/legal/` (`politica-de-privacidad.md`,
`terminos-de-servicio.md`) but are not published, still contain placeholders, and show the
owner's personal Gmail as the contact address.

## Goal

A static, Spanish-only, mainly informative website at `https://strongerfitapp.cl` that
presents the app, links to Google Play, and publishes the legal, account-deletion and
contact pages Google Play requires. It does not replicate the app's features.

The web version of the app (PWA for iPhone and desktop) is a separate project with its own
spec. It is out of scope here.

## Decisions

| Topic | Decision |
|---|---|
| Domain | `strongerfitapp.cl` (bought by the owner at NIC Chile). `www` redirects to the apex. |
| Stack | Astro (static output) in a new workspace `web/` (`@strongerfit/web`), with React islands via `@astrojs/react` where interaction is needed. |
| Hosting | Vercel, project root `web/`. The owner sets up Vercel, DNS and email; the code only ships config and docs. |
| Account deletion | Web sign-in with email and password, then the existing `DELETE /v1/me` (same 4-day grace as the app). |
| Contact | `contacto@strongerfitapp.cl` forwarded to the owner's Gmail (ImprovMX). No contact form: visible address plus a `mailto:` button. |
| Play button before launch | Disabled "Próximamente en Google Play". One constant `PLAY_URL` switches it to the real link. |
| Price | "Gratis durante el lanzamiento"; a paid plan may come later. |
| Visual direction | Dark hero, light editorial sections, "Bosque y miel" palette. Website only; the app's palette does not change. |
| Analytics / cookies | None in v1, so no cookie banner. |

## Global constraints

- Spanish only. Copy follows the app's tone (tú, short sentences).
- Zero JavaScript on every page except `/eliminar-cuenta`.
- Fonts self-hosted from `web/public/fonts/` (Barlow Condensed ExtraBold, Space Grotesk 400/500/700). No Google Fonts or other third-party requests, so the privacy policy needs no new processor.
- The site never shows a raw error from Supabase or the API.
- WCAG 2.2 AA contrast on both backgrounds, visible focus, skip link, keyboard-only navigation works.
- Lighthouse target ≥ 95 in Performance, Accessibility, Best Practices and SEO (mobile).
- Legal text has a single source: `docs/legal/*.md`. The site renders those files at build time and never copies them.

## A. Structure

```
web/
  package.json            @strongerfit/web; scripts: dev, build, preview, typecheck (astro check)
  astro.config.mjs        site: 'https://strongerfitapp.cl', output: 'static', integrations: react, sitemap
  vercel.json             security headers, www → apex redirect
  src/
    config.ts             PLAY_URL, CONTACT_EMAIL, SUPABASE_URL, SUPABASE_ANON_KEY, API_URL (from PUBLIC_* env)
    styles/tokens.css     palette, type scale, spacing (website only)
    styles/global.css     reset, base typography, focus styles, utilities
    layouts/Base.astro    <head> (title, description, Open Graph, canonical), skip link, Header, Footer
    layouts/Legal.astro   Base + readable column for long Markdown text
    components/
      Header.astro        logo, anchors, Play button; mobile menu with <details>
      Footer.astro
      PlayButton.astro    disabled "Próximamente" when PLAY_URL is empty, link otherwise
      PhoneFrame.astro    screenshot inside a phone frame
      sections/Hero.astro, WhatIs.astro, Features.astro, Screenshots.astro, Download.astro, Faq.astro
      DeleteAccountForm.tsx   React island
    lib/
      legal.ts            reads and renders docs/legal/<file>.md
      delete-account.ts   deletion logic with injected client and fetch (no DOM)
      delete-account.test.ts
    pages/
      index.astro         the six sections
      privacidad.astro    Legal layout + politica-de-privacidad.md
      terminos.astro      Legal layout + terminos-de-servicio.md
      eliminar-cuenta.astro
      contacto.astro
      404.astro
  public/
    fonts/                woff2 files (OFL licensed)
    screenshots/          WebP versions of app screenshots from docs/design
    og.png                1200×630 share image
    favicon.png           from frontend/assets/favicon.png
    robots.txt
  test/
    build.test.ts         checks on the built dist/ output
```

The root `package.json` already lists workspaces; add `"web"`. Add `web/**/*.test.ts` to the
`include` list of the root `vitest.config.ts`. `astro check` runs as the workspace's
`typecheck`, so `npm run check` covers the site.

## B. Visual design

Direction "Y · Bosque y miel": impact in the hero, calm reading below.

**Palette (`tokens.css`):**

| Token | Value | Use |
|---|---|---|
| `--forest` | `#22332A` | hero and header background, body text on light |
| `--forest-line` | `#33473B` | borders on dark, phone frame |
| `--honey` | `#E3C766` | accent on dark: highlighted headline words, primary button, tag |
| `--copper` | `#C98B52` | secondary underline, section numbers on dark |
| `--copper-text` | `#8A5A2B` | section numbers and small accents on light (AA on sand) |
| `--green` | `#4F7A57` | highlighted words in section titles on light |
| `--sand` | `#F5F1E8` | section background |
| `--card` | `#FFFFFF` | cards |
| `--card-line` | `#E6DECD` | card borders |
| `--cream` | `#F5F0E4` | text on dark |
| `--muted` | `#5E6158` | secondary text on light |

A 6 px strip at the very top shows honey, copper and green in thirds.

Every text and background pair used must pass AA. The plan checks each pair with a
contrast test and adjusts the value if one fails.

**Type:** headings in Barlow Condensed ExtraBold, uppercase, line-height 0.9. Body in Space
Grotesk 400, 16–18 px, line-height 1.5. Hero headline `clamp(3rem, 9vw, 6rem)`.

**Layout:** max content width 1120 px; legal column 70 ch. Mobile first, breakpoints at
640 px and 1024 px. On mobile the hero stacks text above the phone.

## C. Home page

Header (sticky, `--forest`): logo "STRONGERFIT", anchors Qué es · Funciones · Capturas ·
Preguntas, Play button. On mobile the anchors collapse into a `<details>` menu.

1. **Hero (`#inicio`).** Tag "Entrenamiento · Nutrición · Progreso". Headline "Más fuerte
   <honey>cada semana.</honey>". Lead: "Rutinas, comidas y progreso en una sola app,
   adaptados a tus días, tu equipo y tus metas." Play button and "Conocer la app"
   (anchor to `#que-es`, copper underline). Home screenshot in `PhoneFrame`.
2. **Qué es (`#que-es`, "02").** What StrongerFit is, who it is for (beginners and
   intermediates, training at home or at the gym), the problem (training without a plan,
   eating without data), and three advantages: a plan that adapts to your days and
   equipment; health data kept private; works without a connection.
3. **Funciones (`#funciones`, "03").** Six cards, each with an icon, title and one sentence,
   matching what the app has today:
   - Programas y sesión guiada
   - Biblioteca de ejercicios
   - Diario y metas de alimentación
   - Escáner de código de barras y registro con foto
   - Progreso
   - Sueño
4. **Capturas (`#capturas`, "04").** Horizontal strip with CSS scroll-snap (no JS) of five
   screenshots from `docs/design/` (home, training, nutrition diary, food, progress), each
   with a short caption and real `alt` text.
5. **Descarga (`#descarga`, "05").** Logo, one sentence, Play button, requirements:
   "Android 10 o superior. Gratis durante el lanzamiento."
6. **Preguntas frecuentes (`#preguntas`, "06").** `<details>` items:
   - ¿Qué es StrongerFit?
   - ¿Cómo creo una cuenta? (in the app, with email and password)
   - ¿Es gratuita? "Sí, es gratis durante el lanzamiento. Si en el futuro agregamos un plan
     de pago, lo avisaremos con anticipación."
   - ¿Cómo recupero mi cuenta? (in the app, "Olvidé mi contraseña")
   - ¿Qué dispositivos son compatibles? (Android 10 or later; iPhone not yet)
   - ¿Cómo elimino mi cuenta? (link to `/eliminar-cuenta`)
   - ¿Cómo contacto a soporte? (link to `/contacto`)

Footer (on every page): logo, one-line description, links Inicio · Privacidad · Términos ·
Eliminar cuenta · Contacto, "© 2026 StrongerFit". The year comes from the build date.

## D. Legal pages

`/privacidad` and `/terminos` use `Legal.astro` and render the Markdown files from
`docs/legal/` at build time (`lib/legal.ts`, reading the file with `node:fs` and rendering
with Astro's Markdown pipeline). The page title comes from the file's first `#` heading.

Before the first production deploy, the owner completes the drafts. This is a release
precondition, not a code task:

- `[FECHA DE PUBLICACIÓN]`, `[REGIÓN DE SUPABASE]`, `[PLAZO DE RETENCIÓN DE RESPALDOS…]`,
  `[DEFINIR: rango de edad…]`.
- Replace the personal Gmail with `contacto@strongerfitapp.cl`.

The build test (section G) fails while any of those placeholders or the Gmail address
appear in the output. Production cannot ship drafts.

## E. `/eliminar-cuenta`

**Static content** (readable without JS and by the Play reviewer):

- From the app: Perfil → Privacidad, salud y datos → Eliminar cuenta.
- From this page, without the app: the form below.
- What is deleted: account, profile, health data, training, food diary and progress.
- When: 4 days after the request. During that time, signing in to the app lets you cancel.
- What is kept and for how long: backups, with the period from the privacy policy.
- Help: `contacto@strongerfitapp.cl`.

**`lib/delete-account.ts`:**

```ts
type AuthClient = {
  signInWithPassword(c: { email: string; password: string }):
    Promise<{ data: { session: { access_token: string } | null }; error: { code?: string } | null }>;
  signOut(): Promise<unknown>;
};
export type DeleteResult =
  | { ok: true; scheduledFor: string }
  | { ok: false; reason: 'credentials' | 'network' | 'server' };
export async function requestAccountDeletion(
  deps: { auth: AuthClient; fetch: typeof fetch; apiUrl: string },
  email: string, password: string,
): Promise<DeleteResult>
```

1. `signInWithPassword` with the email trimmed and lowercased. An `error` with code
   `invalid_credentials` or `email_not_confirmed` returns `credentials`. Any other error,
   or no session, returns `server`. A thrown error returns `network`.
2. `fetch(`${apiUrl}/v1/me`, { method: 'DELETE', headers: { Authorization: 'Bearer …' } })`.
   A thrown error returns `network`.
3. Only `202` with a body that passes `AccountDeletionSchema` from `@strongerfit/contracts`
   and has `status: 'pending'` returns `ok` with `scheduledFor`. Anything else (204,
   invalid body, `status: 'none'`) returns `server`.
4. `signOut()` runs in `finally` whenever a session was created. Its errors are ignored.

**`DeleteAccountForm.tsx`** (`client:load`):

- Fields: email, password, required checkbox "Entiendo que mi cuenta y todos mis datos se
  eliminarán en 4 días."
- Supabase client: `createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession:
  false, autoRefreshToken: false } })`. The session lives only in memory.
- Messages:
  - `credentials`: "Correo o contraseña incorrectos." This is the same text as sign-in, so
    the form does not reveal whether an email has an account.
  - `network`: "No hay conexión. Inténtalo de nuevo."
  - `server`: "No pudimos completar la solicitud. Inténtalo más tarde o escríbenos a
    contacto@strongerfitapp.cl."
  - `ok`: "Listo. Tu cuenta se eliminará el <fecha en es-CL>. Si cambias de opinión, inicia
    sesión en la app antes de esa fecha." The form is replaced by this message.
- Validation before sending: valid email, non-empty password, checkbox checked.
- While sending, the button is disabled and reads "Un momento…". Messages use `role="status"`
  or `role="alert"`.
- Without JS, the static instructions and the in-app path stay usable.

Sign-in attempts are rate-limited by Supabase Auth (`sign_in_sign_ups`).

## F. Deployment, domain, email

Owned and run by the owner. The code ships `vercel.json` and the step list
`docs/operations/web.md`:

1. Buy `strongerfitapp.cl` at NIC Chile.
2. Create the Vercel project with root `web/`, framework Astro. Set `PUBLIC_SUPABASE_URL`,
   `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_API_URL`, and optionally `PUBLIC_PLAY_URL`.
3. At NIC Chile, point the nameservers to Vercel DNS. Add `strongerfitapp.cl` and
   `www.strongerfitapp.cl` to the project.
4. In Vercel DNS, add the ImprovMX MX and SPF records. In ImprovMX, forward
   `contacto@strongerfitapp.cl` to the owner's Gmail.
5. In the API's environment (remote Supabase function secrets), add
   `https://strongerfitapp.cl` to `ALLOWED_ORIGINS`. CORS is already driven by that variable
   (`backend/src/lib/config.ts`), so no backend code changes.
6. Complete the legal placeholders (section D), deploy, and enter the URLs in Play Console:
   privacy policy `https://strongerfitapp.cl/privacidad`, account deletion
   `https://strongerfitapp.cl/eliminar-cuenta`, website `https://strongerfitapp.cl`.
7. When the app is published, set `PUBLIC_PLAY_URL` and redeploy.

**`vercel.json` headers** on every route:

- `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self';
  img-src 'self' data:; font-src 'self'; connect-src 'self' <SUPABASE_URL> <API_URL>;
  frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

Plus a permanent redirect from `www.strongerfitapp.cl` to `strongerfitapp.cl`.

The Supabase and API origins in `connect-src` are the production values written in
`vercel.json`. If Astro inlines scripts or styles, set `build.inlineStylesheets: 'never'`
so the CSP holds without `'unsafe-inline'`.

## G. Testing

- **Unit (vitest, `web/src/lib/delete-account.test.ts`), with fake `auth` and `fetch`:**
  - 202 pending returns `ok` with the date and calls DELETE on `<apiUrl>/v1/me` with the bearer token;
  - `invalid_credentials` returns `credentials` and never calls fetch;
  - a thrown sign-in error and a thrown fetch error both return `network`;
  - 204, an invalid body and `status: 'none'` return `server`;
  - `signOut` runs exactly once after any outcome with a session, and never without one;
  - the email is trimmed and lowercased.
- **Build (`web/test/build.test.ts`, runs against `web/dist`, skipped with a clear message
  when `dist` is missing):**
  - `index.html`, `privacidad/index.html`, `terminos/index.html`,
    `eliminar-cuenta/index.html`, `contacto/index.html` and `404.html` exist;
  - no HTML file contains `[FECHA`, `[REGIÓN`, `[PLAZO`, `[DEFINIR` or `@gmail.com`;
  - every internal `href` resolves to a built file or an existing anchor id;
  - every `<img>` has a non-empty `alt`, and only `eliminar-cuenta` loads a `<script>`.
- **Contrast:** a unit test over the token pairs listed in section B, using the same WCAG
  formula as `frontend/src/theme/contrast.ts`.
- `npm run check` (typecheck incl. `astro check`, lint, vitest) passes.
- Manual check before release: Lighthouse mobile on the Vercel preview, keyboard-only
  pass, and a real deletion run against the local Supabase stack.

Because the legal placeholders are still in the drafts, the build test fails until the
owner completes them. While developing, run it with `ALLOW_LEGAL_DRAFTS=1`, which skips
only the placeholder check. The production deploy does not set that variable.

## Out of scope (follow-ups)

- Web version of the app (PWA for iPhone and desktop): its own spec.
- Contact form, waiting list, analytics, English version.
- Changing the app's palette to match the website.
- Custom sending address for `contacto@` (replies leave from Gmail for now).
