# Recuperación de nutrición (12 diciembre 2026)

La app de `frontend/eas.json` usa el proyecto `xwzpdaiaxmkcnepqxcky` y su función
`/functions/v1/api`. El merge `8b962dd` actualizó el cliente, pero el esquema y la
función remotos siguen siendo anteriores a las funciones del 8 de diciembre.
No se modificó el proyecto remoto durante esta investigación.

## Evidencia reproducible

Ejecutar desde la raíz: `npm run deployment:check`. Solo hace GET con la clave
pública de la configuración; no imprime claves ni consulta filas privadas
(`limit=0`). También acepta `preview` como argumento o las tres variables
`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`.

| Síntoma | Evidencia remota | Causa |
| --- | --- | --- |
| Comidas no guardadas | `food_logs?select=entry_name&limit=0`: HTTP 400, `42703` | `foodLogRows()` siempre incluye `entry_name`, incluso null; falta la columna añadida por `20261208000002_saved_food_combinations.sql` |
| Escáner sin producto | `/functions/v1/api/v1/nutrition/barcode/3017620422003`: HTTP 404; OpenAPI no contiene la ruta | La función desplegada es antigua; además faltan `barcode_cache`, `barcode_request_budget` y `reserve_barcode_request` de `20261208000003_barcode_cache.sql` |
| Plan de comidas aparenta guardarse | `MealPlanScreen` mostraba éxito y descartaba la propuesta al llamar a `mutate`, antes de la respuesta; sin `targetId` ni siquiera enviaba nada | Confirmación prematura y errores silenciados en guardar, intercambiar y registrar; se reproduce con una escritura rechazada por consentimiento en el stack local |
| Gasto de entrenamiento en cero | `workout_sessions?select=energy_kcal&limit=0`: HTTP 400, `42703`; falta `session_exercise_energy` | Falta `20261208000001_session_energy.sql`; el cliente convertía el error de lectura en cero |

El remoto sí reconoce `food_logs.unit`, `food_logs.position`, las tablas de
planes y la RPC `save_meal_plan` (deniega anon con `42501`, en vez de responder
tabla/función inexistente). No se puede demostrar un fallo autenticado remoto
de generación/guardado de planes sin una sesión del propietario. No se atribuye
ese síntoma a una migración inexistente de planes.

En local, `supabase_migrations.schema_migrations` contiene las 12 versiones del
repositorio, hasta `20261208000003`. La CLI no tiene proyecto enlazado ni token
de gestión: `supabase migration list --workdir backend` devuelve
`ProjectRefNotLinkedError` y `projects list` pide login. Por eso la comparación
remota usa las firmas del esquema expuestas por PostgREST, no el historial de
migraciones. Esas firmas prueban que faltan los cambios de las tres migraciones
del 8 de diciembre; el historial exacto debe confirmarlo el operador autenticado.
No conceder SELECT a anon: el rechazo de acceso es el comportamiento correcto.

El catálogo `usda-sr-fndds-recetas-cl-6` cabe en las columnas versionadas. El
diario conserva nombres y nutrientes como snapshots; no rechaza ids históricos.
La cámara ya usa `expo-camera`, tiene plugin y permisos en `app.config.ts`; el
404 remoto se reproduce escribiendo el código, sin usar cámara.

Referencias de código:

- Comidas: [nutrition.mappers.ts:31](../../frontend/src/features/nutrition/data/nutrition.mappers.ts#L31)
  y [migración de Mi comida:2](../../backend/supabase/migrations/20261208000002_saved_food_combinations.sql#L2).
- Escáner: [montaje de función:5](../../backend/supabase/functions/api/index.ts#L5)
  y [ruta de códigos:23](../../backend/src/nutrition/barcode.ts#L23).
- Planes: [confirmación pendiente:45](../../frontend/src/features/nutrition/MealPlanScreen.tsx#L45)
  y [mutaciones esperadas:34](../../frontend/src/app/meal-plan.tsx#L34).
- Entrenamiento: [consulta de gasto:59](../../frontend/src/features/training/data/training.repository.ts#L59)
  y [migración de energía:3](../../backend/supabase/migrations/20261208000001_session_energy.sql#L3).

## Pasos del propietario

Desde este checkout, con acceso de administrador al proyecto:

```sh
npx supabase login
npx supabase link --project-ref xwzpdaiaxmkcnepqxcky --workdir backend
npx supabase migration list --workdir backend
npx supabase db push --dry-run --workdir backend
```

Revisar que los pendientes sean estos archivos y aplicar solo después de
comprobarlo (el agente no ejecutó estas escrituras remotas):

- `20261208000001_session_energy.sql`
- `20261208000002_saved_food_combinations.sql`
- `20261208000003_barcode_cache.sql`

```sh
npx supabase db push --workdir backend
npx supabase functions deploy api --project-ref xwzpdaiaxmkcnepqxcky --workdir backend
npm run deployment:check
```

La función necesita `SUPABASE_URL`, `SUPABASE_ANON_KEY` y
`SUPABASE_SERVICE_ROLE_KEY` (Supabase los proporciona al runtime); para web
revisar `ALLOWED_ORIGINS`. La app necesita las tres `EXPO_PUBLIC_*` indicadas
arriba. Nunca poner una clave de servicio en EAS/Expo ni en archivos versionados.

La actualización de esquema y función repara el contrato del cliente ya
instalado. Para recibir las nuevas confirmaciones, avisos y tratamiento del
gasto desconocido hay que distribuir un nuevo build de la app. No cambió la
configuración nativa de cámara. Las sesiones anteriores a la migración quedan
con gasto cero; no se inventa ni se recalcula retroactivamente su gasto.

Después del despliegue: entrar con una cuenta con consentimiento, registrar
comida y volver a abrir la app, buscar un código manual y con cámara, guardar
e intercambiar un plan, registrar una comida del plan y terminar un entrenamiento.
Verificar el gasto en el mismo día local en Alimentación y la ausencia de datos
entre cuentas. El verificador comprueba existencia de esquema y ruta; las
pruebas autenticadas/pgTAP comprueban RLS, consentimiento y persistencia.

## Validación de la corrección

- `npm run check`: tipos y lint sin errores ni advertencias; 595 tests y umbrales
  de cobertura aprobados.
- `TZ=America/Santiago npm run test:integration`: 26 tests aprobados, incluido
  gasto por usuario/día local y rollback de una minuta rechazada por RLS.
- `supabase db lint` sin errores; `supabase test db`: 244 assertions aprobadas.
  Las dos assertions de cascada ahora filtran la cuenta de su fixture para no
  contar datos ajenos dejados por pruebas de integración; no se reseteó la base.
- Tipos generados de la base local idénticos al archivo versionado.
- Exportación Expo Android/web, build Astro y `scan:bundle` aprobados.
- Catálogo validado (928 alimentos, 371 listas de sinónimos); 31 tests Python
  aprobados.
- `npm run deployment:check` falla de forma esperada con siete comprobaciones
  remotas: identifica los cambios ausentes y la función antigua.

No se probó una cámara física ni una sesión privada del proyecto remoto.
