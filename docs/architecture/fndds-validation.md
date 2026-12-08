# Validación del catálogo FNDDS (2026-12-08)

Base: `feat/website` (`dab9309`). Catálogo: `usda-sr-fndds-2021-2023-cl-5`.

## Datos y curaduría

- 371 alimentos añadidos; total 867 = 482 SR Legacy + 371 FNDDS + 14 propios.
- 109 bebidas, 201 platos/sándwiches/sopas y 61 postres/snacks.
- Fuente oficial: [Survey (FNDDS) 2021–2023, JSON publicado 2024-10-31](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_json_2024-10-31.zip).
- ZIP y JSON fijados por SHA-256 en `fndds-release.json`; nutrientes por 100 g
  sin estimación, con validación de identidad, período, unidades y rangos.
- Los 371 tienen nombres españoles cotejados con la descripción original,
  sinónimos, categoría, rol, procedencia CC0 y al menos una medida casera positiva.
- Ejemplos: café de grano, instantáneo, cortado/macchiato, café con leche,
  capuchino, latte, té con leche, sándwich de queso, jamón y queso, hamburguesa,
  hot dog, pizza, tacos, empanadas USDA, sopas, avena con leche, pasta, arroz frito,
  helados, queques y cabritas.
- No se importan jugo de naranja natural ni jugo de manzana ya cubiertos por
  SR Legacy. Variantes de recetas, ingredientes y preparación conservan nombres
  distintos; no se incorporan variantes de marcas o cadenas.
- Los 14 propios conservan exactamente sus datos; los 496 IDs anteriores y
  snapshots del diario se mantienen. Las minutas y sus intercambios conservan
  los candidatos anteriores: FNDDS tiene `planningEligible: false`.

## Validación reproducible

- `npm run check`: lint y typecheck de los workspaces pasan; **511 pruebas pasan,
  14 omitidas** por la configuración existente (integración requiere su entorno).
- `python3 scripts/test_import_foods.py`: **24 pruebas pasan** con fixtures CSV/JSON
  sintéticos, incluyendo hash, descripción, dataset, período, duplicados, unidades,
  nutrientes faltantes, porciones, conversiones y salida estable.
- Sinónimos: [generación, política y muestra aleatoria antes/después](fndds-synonyms.md).
- `python3 scripts/check-food-catalog.py`: descarga y verifica ambos ZIP oficiales;
  `--check` confirma **867 alimentos, 0 excluidos**, sin cambiar archivos.
  CI ejecuta esta comprobación junto con sus verificaciones habituales.
- Exportación de producción Android Hermes y web: pasa. `scan-bundle`: 32 archivos limpios.
- Navegador Orca, 390 × 844: pantalla de fuentes, enlaces y búsqueda
  `cafe con leche` (primer resultado, taza de 248 g y 99 kcal), selección y chip de
  porción revisados. Capturas: [fuentes](../design/food-sources.png),
  [búsqueda](../design/fndds-search.png).

## Tamaño de los bundles

Mismo entorno y comando antes/después:
`npm run export --workspace @strongerfit/frontend -- --output-dir <destino>`.
Suma de archivos `.hbc` Android y `.js` web; gzip por archivo con timestamp fijo,
sin incluir assets, sourcemaps ni metadatos.

| Plataforma | Antes (bytes) | Después (bytes) | Diferencia | Diferencia gzip |
| --- | ---: | ---: | ---: | ---: |
| Android Hermes | 7.069.596 | 7.209.976 | +140.380 (+137,1 KiB, 2,0 %) | +51.611 (+50,4 KiB) |
| JavaScript web | 4.240.203 | 4.500.903 | +260.700 (+254,6 KiB, 6,1 %) | +29.598 (+28,9 KiB) |

No se empaquetan los archivos oficiales ni el mapeo de curaduría: solo el resultado.

## Rendimiento y decisiones pendientes de revisión

`node scripts/benchmark-food-search.mjs`: 1.600 consultas sobre 867 alimentos,
Node 26/Linux, escritorio: mediana 0,7–0,8 ms, p95 1,1–1,4 ms, p99 1,4–1,9 ms;
primera consulta 5,8–6,8 ms. El índice WeakMap evita repetir normalización,
`useDeferredValue` mantiene la escritura independiente y el resultado visible
se limita a 30 filas. Esta medición **no sustituye una prueba en un teléfono de
gama baja**, que queda pendiente antes del lanzamiento público.

Las traducciones fueron revisadas técnicamente contra USDA; falta revisión de un
nutricionista chileno antes de lanzamiento. Los pesos de porciones son estadounidenses.
En 48 bebidas se convierte la onza líquida explícita sin hielo a taza estadounidense
(8 fl oz), sin asumir densidad de agua. Los hot dogs no representan un completo con
palta/tomate/mayonesa; «completo» permite encontrar la base y el nombre lo aclara.
Las empanadas se identifican como receta USDA. Las etiquetas de ingredientes son
conservadoras y no certifican ausencia de alérgenos. La pantalla conserva esta
distinción entre datos USDA, consulta colaborativa OFF y recetas propias estimadas.
