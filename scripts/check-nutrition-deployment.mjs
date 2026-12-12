import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Read-only probes: never create users, log food, reserve OFF requests or apply SQL.
export const schemaChecks = [
  ['food_logs', 'unit,position', '20261204000001_food_log_unit.sql / 20261126000007_nutrition_writes.sql'],
  ['food_logs', 'entry_name', '20261208000002_saved_food_combinations.sql'],
  ['saved_food_combinations', 'id', '20261208000002_saved_food_combinations.sql'],
  ['workout_sessions', 'energy_kcal,energy_weight_kg,energy_rule_version', '20261208000001_session_energy.sql'],
  ['session_exercise_energy', 'session_id,kcal', '20261208000001_session_energy.sql'],
  ['barcode_cache', 'code', '20261208000003_barcode_cache.sql'],
  ['barcode_request_budget', 'id', '20261208000003_barcode_cache.sql'],
  ['nutrition_targets', 'id,target_kcal', '20261124000004_nutrition_progress.sql'],
  ['meal_plans', 'id,params,nutrition_target_id', '20261124000004_nutrition_progress.sql'],
  ['planned_meals', 'plan_id,day,slot,items', '20261124000004_nutrition_progress.sql'],
];

export async function inspectDeployment(config, request = fetch) {
  const headers = { apikey: config.EXPO_PUBLIC_SUPABASE_ANON_KEY };
  const base = config.EXPO_PUBLIC_SUPABASE_URL.replace(/\/$/, '');
  const checks = await Promise.all(schemaChecks.map(async ([table, columns, migration]) => {
    const response = await request(`${base}/rest/v1/${table}?select=${columns}&limit=0`, { headers });
    const body = await response.json();
    // Permission denial is expected for anon; it establishes existence only.
    // It does NOT prove authenticated RLS/consent policies or RPC behavior.
    return { name: `${table}(${columns})`, ok: response.ok || body.code === '42501',
      detail: `HTTP ${response.status}; ${body.code ?? 'OK'}; ${migration}` };
  }));
  const response = await request(`${config.EXPO_PUBLIC_API_URL.replace(/\/$/, '')}/openapi.json`, { headers });
  const document = await response.json();
  const paths = Object.keys(document.paths ?? {});
  checks.push({ name: 'barcode API route', ok: response.ok && paths.some((path) => path.endsWith('/v1/nutrition/barcode/{code}')),
    detail: `HTTP ${response.status}; deploy functions/api after migrations` });
  return checks;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const eas = JSON.parse(await readFile(new URL('../frontend/eas.json', import.meta.url), 'utf8'));
    const profile = process.argv[2] ?? 'production';
    const config = { ...eas.build[profile]?.env };
    for (const name of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'EXPO_PUBLIC_API_URL']) {
      if (process.env[name]) config[name] = process.env[name];
      if (!config[name]) throw new Error(`Missing configuration: ${name}`);
    }
    const checks = await inspectDeployment(config);
    for (const check of checks) console.log(`${check.ok ? 'PASS' : 'FAIL'} ${check.name}: ${check.detail}`);
    if (checks.some((check) => !check.ok)) process.exitCode = 1;
  } catch {
    // Do not echo fetch errors/URLs/headers that could include credentials.
    console.error('Deployment inspection failed. Check connectivity and the three EXPO_PUBLIC_* variables.');
    process.exitCode = 1;
  }
}
