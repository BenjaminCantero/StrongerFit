# Sitio web strongerfitapp.cl

Sitio público estático (Astro) en `web/`. Diseño: `docs/superpowers/specs/2026-12-05-website-design.md`.

## Desarrollo local

```bash
ALLOW_LEGAL_DRAFTS=1 npm run dev -w @strongerfit/web      # http://localhost:4321
ALLOW_LEGAL_DRAFTS=1 npm run build -w @strongerfit/web    # genera web/dist
npx vitest run web                                         # pruebas (las de build usan web/dist)
```

`ALLOW_LEGAL_DRAFTS=1` permite compilar mientras los textos legales tienen marcadores
(`[FECHA…]`, `[REGIÓN…]`, `[PLAZO…]`, `[DEFINIR…]`) o el Gmail personal. Sin esa variable el
build falla a propósito. La comprobación de páginas legales vacías corre siempre.

Para probar `/eliminar-cuenta` contra el stack local: `ALLOWED_ORIGINS=http://localhost:4321`
en el entorno de la función `api`, y `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`,
`PUBLIC_API_URL` con los valores de `supabase status`.

## Puesta en marcha (una vez)

1. Comprar `strongerfitapp.cl` en NIC Chile.
2. Crear el proyecto en Vercel desde el repositorio: Root Directory `web`, framework Astro,
   "Include files outside the root directory" activado, Node.js 24.
3. Variables de entorno en Vercel:
   - Production y Preview: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_API_URL`.
   - **Solo Preview:** `ALLOW_LEGAL_DRAFTS=1`.
   - Más adelante: `PUBLIC_PLAY_URL` (ver paso 9).
4. En NIC Chile, apuntar los servidores de nombres a Vercel DNS. En Vercel, agregar
   `strongerfitapp.cl` y `www.strongerfitapp.cl` al proyecto.
5. Correo: crear la cuenta en ImprovMX, agregar en Vercel DNS sus registros MX y SPF, y reenviar
   `contacto@strongerfitapp.cl` al Gmail. Probar enviando un correo de prueba.
6. API: agregar `https://strongerfitapp.cl` a `ALLOWED_ORIGINS` en los secretos de la función
   `api` del proyecto Supabase remoto (separado por comas si ya hay otros).
7. Completar los textos legales en `docs/legal/` (fecha, región, plazo de respaldos, edad mínima,
   correo `contacto@strongerfitapp.cl`) y hacer commit.
8. Desplegar a producción y registrar en Play Console:
   - Política de privacidad: `https://strongerfitapp.cl/privacidad`
   - Eliminación de cuenta: `https://strongerfitapp.cl/eliminar-cuenta`
   - Sitio web: `https://strongerfitapp.cl`
9. Cuando la app esté publicada: definir `PUBLIC_PLAY_URL` en Production y volver a desplegar.

## Checklist antes de cada publicación

- [ ] `ALLOW_LEGAL_DRAFTS` **no** está definida en Production.
- [ ] En la vista previa, `/privacidad` y `/terminos` muestran el texto completo.
- [ ] `/privacidad/` redirige a `/privacidad` (sin 404) y `/`, `/eliminar-cuenta`, `/contacto` cargan.
- [ ] `connect-src` de `web/vercel.json` coincide con los orígenes actuales de Supabase y de la API.
- [ ] `ALLOWED_ORIGINS` de la API incluye `https://strongerfitapp.cl`.
- [ ] Lighthouse móvil ≥ 95 en las cuatro categorías.
- [ ] La política de privacidad lista como encargados de tratamiento a Vercel (hosting y registros: IP y user agent) y a ImprovMX (reenvío de correo), además de Supabase.
- [ ] Vercel Deployment Protection sigue activa en Preview: esas compilaciones usan `ALLOW_LEGAL_DRAFTS=1` y contienen el texto legal en borrador (con el Gmail personal). O reemplaza antes ese correo.
- [ ] Prueba real de `/eliminar-cuenta` con una cuenta de prueba, cancelada después.

## CSP

`web/vercel.json` no admite comentarios, así que esto queda aquí:

- Si cambia la URL del proyecto Supabase o de la API, actualizar `connect-src`. Si no,
  `/eliminar-cuenta` falla sin mensaje claro (el navegador bloquea la petición).
- Si `npx vitest run web/test/build.test.ts` dice que falta un hash (por ejemplo tras actualizar
  Astro), ejecutar `node web/scripts/csp-hashes.mjs` y copiar los hashes en `script-src` /
  `style-src`.

## Límite de intentos

El formulario de `/eliminar-cuenta` solo está limitado por Supabase Auth
(`sign_in_sign_ups`, por IP). No hay captcha ni límite propio. Si aparece abuso: agregar
Cloudflare Turnstile al formulario y activar captcha en Supabase Auth.

## Cancelar a mano una eliminación pendiente

Cuando alguien sin la app pide cancelar por correo:

1. Comprobar que el correo llegó **desde la dirección de la cuenta**.
2. Comprobar que la fecha programada no pasó.
3. En el SQL Editor del proyecto Supabase:

```sql
update public.data_requests
set status = 'cancelled', completed_at = now()
where user_id = (select id from auth.users where email = lower('<correo>'))
  and kind = 'delete' and status = 'pending' and scheduled_for > now()
returning id;
```

Si no devuelve ninguna fila, no se canceló nada: la fecha ya pasó, la solicitud ya no está
pendiente o el correo no coincide. No respondas que se canceló.

4. Responder confirmando la cancelación.

## Imagen para compartir

`web/public/og.png` se genera con `node web/scripts/og.mjs` y se versiona.
