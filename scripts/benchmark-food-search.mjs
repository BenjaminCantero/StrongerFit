// Reproducible CPU microbenchmark; does not claim to replace a physical Android device test.
// Run: node scripts/benchmark-food-search.mjs
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import ts from 'typescript';

const transpile = async (path) => {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
};
const { foodCatalog } = await transpile('../packages/nutrition-engine/src/foods.generated.ts');
const { searchFoods } = await transpile('../frontend/src/features/nutrition/domain/food-search.ts');
const queries = ['c', 'ca', 'caf', 'cafe con leche', 'sandwich queso', 'aguacate', 'frijoles', 'completo', 'arroz', 'sopa', 'galleta', 'latte', 'fresa', 'pollo', 'a', 'noexiste'];
const cold = performance.now();
searchFoods(foodCatalog, 'cafe con leche');
const coldMs = performance.now() - cold;
const times = [];
for (let round = 0; round < 100; round++) {
  for (const query of queries) {
    const start = performance.now();
    const results = searchFoods(foodCatalog, query);
    times.push(performance.now() - start);
    if (results.length > 30) throw new Error('Result cap violated');
  }
}
times.sort((a, b) => a - b);
const percentile = (fraction) => Number(times[Math.floor(times.length * fraction)].toFixed(3));
console.log(JSON.stringify({ runtime: process.version, platform: process.platform, foods: foodCatalog.length, queries: times.length,
  coldMs: Number(coldMs.toFixed(3)), medianMs: percentile(0.5), p95Ms: percentile(0.95), p99Ms: percentile(0.99),
  resultCap: 30, note: 'Desktop CPU only; physical low-end phone validation remains necessary.' }, null, 2));
