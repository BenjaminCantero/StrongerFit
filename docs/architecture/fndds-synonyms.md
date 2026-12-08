# Sinónimos FNDDS

Los sinónimos son alternativas de búsqueda en español, incluidos préstamos de uso
habitual como «burger» y «latte». No se pretende ofrecer búsqueda en inglés:
`sourceName` conserva la descripción original para procedencia y no se copia a
`synonyms`. El buscador usa `name` y `synonyms`; no indexa `sourceName`.

`scripts/fndds_synonyms.py` genera los sinónimos desde los nombres españoles
revisados de `fndds-mapping.json`. Las sustituciones reconocen palabras completas
y plurales explícitos; las frases especiales tienen alternativas revisadas.
Un nombre sin alternativa genera un error: nunca se rellena con texto inglés.
Las variantes conservan ingredientes y preparación, por ejemplo bebida vegetal,
descafeinado, sin queso o sin grasa añadida. Los sándwiches de helado tienen su
propia regla; no se convierten en pan con helado. No se equipara tortilla de maíz
con tortilla de choclo. La unicidad ignora mayúsculas, tildes y espacios repetidos.

Para actualizar:

```sh
python3 scripts/fndds_synonyms.py
python3 scripts/import-foods.py <directorio-SR-Legacy> --fndds <surveyDownload.json>
python3 scripts/fndds_synonyms.py --check
python3 scripts/import-foods.py <directorio-SR-Legacy> --fndds <surveyDownload.json> --check
python3 scripts/test_import_foods.py
```

`python3 scripts/check-food-catalog.py` comprueba los sinónimos y descarga las
fuentes oficiales fijadas por hash para ejecutar la importación con `--check`.
Las pruebas rechazan listas vacías, alias vacíos, duplicados, alias iguales al
nombre o a `sourceName`, palabras consecutivas repetidas y patrones malformados
como «con de», «de de», «frijols», «panbizcochos» y «pasta integrales».
También comprueban las 371 listas contra el generador para evitar divergencias.

## Revisión del 2026-12-08

Se revisaron las 371 listas regeneradas. Cambiaron 317; las 223 copias del nombre
original inglés se redujeron a cero. No cambian nombres, identidades, nutrientes,
porciones ni otras propiedades de los alimentos. Pasan lint, typecheck, 511
pruebas Vitest (14 omitidas), 24 pruebas Python y la canalización completa
con `--check`: 867 alimentos, cero excluidos.

Muestra de 10 alimentos elegidos con `random.Random(7).sample(changed, 10)` sobre
las filas modificadas, en el orden original del mapeo de `dc165cb`:

| Alimento | Sinónimos anteriores | Sinónimos nuevos |
| --- | --- | --- |
| Burrito de cerdo, porotos, arroz y queso | burrito de cerdo, frijols, arroz y queso | burrito de cerdo, frijoles, arroz y queso |
| Néctar de papaya | Papaya nectar | jugo tipo néctar de papaya |
| Quiche de queso sin carne | Cheese quiche, meatless | tarta salada de queso sin carne |
| Café latte frío | Coffee, Iced Latte | latte frío |
| Café con azúcar | Coffee, pre-sweetened with sugar | café preparado con azúcar |
| Helado de chocolate de máquina | Ice cream, soft serve, chocolate | helado sabor chocolate de máquina |
| Té oolong preparado | Tea, hot, leaf, oolong | infusión de té oolong |
| Pizza de pepperoni de restaurante, masa delgada | Pizza with pepperoni, from restaurant or fast food, thin crust | pizza con pepperoni de restaurante, masa delgada |
| Galleta María | Marie biscuit | galleta tipo maría |
| Café moca frío descremado | Coffee, Iced Cafe Mocha, nonfat | café con chocolate tipo moca frío descremado |
