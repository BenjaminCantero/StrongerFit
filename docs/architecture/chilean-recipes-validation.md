# Recetas chilenas estimadas — fase 4

Base: `feat/website`, commit `1ee3dfe` (fase 3, PR #7). Catálogo final:
`usda-sr-fndds-recetas-cl-6`, **928 alimentos** = 495 SR Legacy + 371 FNDDS +
14 propios anteriores + **48 recetas**. Aumento neto: 61 alimentos.

## Cálculo y curaduría

La única fuente de recetas es
[`chilean-recipes.json`](../../packages/nutrition-engine/data/chilean-recipes.json).
Cada entrada incluye ingredientes existentes por ID estable y gramos, rendimiento
cocido/comestible, número de porciones, medida típica y supuestos. Son formulaciones
originales de cocina casera de StrongerFit, no transcripciones de recetarios ni
valores validados por un nutricionista. El propietario aceptó publicarlas como
estimaciones para esta fase. La nueva curaduría se dedica bajo CC0 1.0.

El pipeline calcula `Σ(nutriente por 100 g del ingrediente × gramos) / gramos de
rendimiento final` para cada nutriente por 100 g de receta. No se escriben nutrientes
en la fuente de recetas. Se redondean a seis decimales al generar; la UI redondea
solo la presentación. Agua y aceite absorbido son ingredientes explícitos; el
rendimiento nunca supera la masa de entrada. La diferencia representa agua perdida.
Los gramos usan el estado crudo/cocido indicado por el alimento: no se aplican
dos veces los cambios de cocción a arroz, carnes o legumbres ya cocidos.

Se agregan 13 básicos SR Legacy ausentes, desde los mismos CSV fijados por SHA-256:
harina, azúcar blanca y rubia, agua, mayonesa, ajo, cilantro, albahaca, ají, levadura,
trigo seco, vacuno seco y canela. Tienen `planningEligible: false`; las recetas
además son `verified: false` y `estimated: true`. Se hereda la unión completa de
restricciones de los ingredientes, incluidas las de marraqueta no verificada.
No cambia la selección automática de minutas, preferencias ni intercambios.

| Ejemplo | Medida | kcal estimadas |
| --- | --- | ---: |
| Cazuela de vacuno | 1 plato, 700 g | 575 |
| Empanada de pino al horno | 1 unidad, 225 g | 535 |
| Completo italiano | 1 unidad, 320 g | 752 |
| Sopaipilla | 1 unidad, 50 g | 161 |

## Conceptos reutilizados y decisiones de revisión

Se reutilizan cuatro conceptos del catálogo, sin cambiar sus nutrientes, pesos o
fuentes originales:

| Búsqueda chilena | ID conservado | Decisión |
| --- | --- | --- |
| Puré de papas | `usda-168555` | Preparación casera con leche entera y mantequilla; se agregan sinónimos. |
| Arroz con leche | `fndds-2705685` | Postre ya presente; sus sinónimos existentes bastan. |
| Barros luco | `fndds-2706960` | Concepto de bistec y queso en pan blanco; alias chileno, nombre/porción USDA conservados. |
| Tallarines con salsa de pino | `fndds-2708838` | Pasta casera con tomate y carne; se agregan aliases. |

El completo italiano usa el hot dog ya existente como ingrediente y agrega palta,
tomate y mayonesa: no duplica la base sin agregados. Las empanadas de pino al horno
y queso fritas especifican ingredientes y proceso distintos de las empanadas USDA.
Los nombres exactos y prefijos siguen por encima de los aliases; no cambian las
reglas del ranking ni el límite de 30 resultados.

Las aproximaciones están explícitas por receta: cranberry cocido para porotos
granados/tórtola, trigo genérico para mote, azúcar rubia para chancaca, vacuno seco
USDA para charqui, gouda para queso mantecoso y especies USDA para mariscos.
Curanto es una versión simplificada en olla sin milcao, chapalele ni longaniza.
El aceite de fritura es cantidad absorbida estimada, no aceite vertido a la olla.
Estas son decisiones revisables de formulación; no certifican equivalencia de
especie, alérgenos ni nutrientes que no aparecen en este catálogo (como sodio).

## Evidencia

- `npm run check`: tipos y lint de los workspaces, **580 pruebas en 68 archivos**,
  todo pasa. Incluye cálculo independiente de las 48 recetas, IDs, gramos,
  rendimiento, porción, herencia de etiquetas, energía y ranking de nombres chilenos.
- `python3 scripts/test_import_foods.py`: **31 pruebas**, todo pasa; cubren cálculo,
  cambio de rendimiento, determinismo por orden de entrada, referencias inválidas,
  gramos no finitos, rendimiento imposible, ingredientes duplicados, nutrientes
  escritos a mano y dependencia entre recetas. La energía de las recetas cumple
  4/4/9 con tolerancia de mayor entre 20 kcal y 20 %. En los ingredientes simples,
  canela y levadura usan corrección por fibra de 53,1 y 26,9 g/100 g respectivamente
  (nutriente 1079 del CSV oficial), sin alterar los nutrientes importados.
- `python3 scripts/check-food-catalog.py`: descarga ambas publicaciones, verifica
  los SHA-256 de archivos/ZIP y confirma `--check`: **928 alimentos, 0 excluidos**.
- Exportación de producción Android Hermes y web: pasa. Escaneo del resultado:
  **32 archivos limpios**. No se incorporan archivos oficiales ni `.env`.
- Los 867 IDs anteriores y sus nutrientes, porciones y procedencia se conservan;
  solo se agregan aliases en los conceptos reutilizados. Los registros del diario
  conservan sus snapshots. Las pruebas comparan minutas e intercambios con/sin
  la ampliación del registro.
- UI en navegador Orca: búsqueda «completo» encuentra primero la receta y muestra
  «Estimado» y el cálculo desde ingredientes; detalle, fuente desplegable y porción
  de 320 g revisados a 320, 390 y 1440 px. La pantalla Fuentes y licencias explica
  la estimación, licencia y revisión pendiente. Capturas:
  [búsqueda](../design/chilean-recipes-search.png),
  [detalle 390 px](../design/chilean-recipes-detail.png),
  [detalle 320 px](../design/chilean-recipes-detail-320.png).

## Tamaño y búsqueda

Mismo entorno Node 26.14/Linux, mismo comando antes/después:
`npm run export --workspace @strongerfit/frontend -- --output-dir <destino>`.
Suma de `.hbc` Android y `.js` web; gzip por archivo con timestamp fijo, excluyendo
assets, mapas y metadatos. Base construida desde `1ee3dfe` antes de editar el catálogo.

| Plataforma | Antes (B) | Después (B) | Delta | Delta gzip |
| --- | ---: | ---: | ---: | ---: |
| Android Hermes | 7.243.569 | 7.285.621 | +42.052 (41,1 KiB; 0,58 %) | +8.288 (8,1 KiB) |
| JavaScript web | 4.513.525 | 4.560.679 | +47.154 (46,0 KiB; 1,04 %) | +6.105 (6,0 KiB) |

`node scripts/benchmark-food-search.mjs`: 1.600 consultas sobre 928 alimentos,
mediana 0,676 ms, p95 1,085 ms y p99 1,644 ms; primera consulta 11,429 ms.
Son mediciones de escritorio. La revisión en teléfono físico sigue pendiente;
esta fase no afirma rendimiento medido en un teléfono de gama baja.
