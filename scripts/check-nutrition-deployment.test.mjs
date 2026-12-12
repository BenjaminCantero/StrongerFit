import { describe, expect, it } from 'vitest';
import { inspectDeployment } from './check-nutrition-deployment.mjs';

const config = { EXPO_PUBLIC_SUPABASE_URL: 'https://db.test', EXPO_PUBLIC_SUPABASE_ANON_KEY: 'public-test',
  EXPO_PUBLIC_API_URL: 'https://db.test/functions/v1/api' };
describe('nutrition deployment inspection', () => {
  it('detects the production failure: missing meal name/energy/cache and stale barcode API', async () => {
    const results = await inspectDeployment(config, async (url, options) => {
      expect(options.method).toBeUndefined();
      if (url.endsWith('/openapi.json')) return Response.json({ paths: { '/api/v1/health': {} } });
      if (url.includes('entry_name') || url.includes('energy_kcal')) return Response.json({ code: '42703' }, { status: 400 });
      if (['saved_food_combinations', 'session_exercise_energy', 'barcode_cache', 'barcode_request_budget'].some((table) => url.includes(table))) {
        return Response.json({ code: 'PGRST205' }, { status: 404 });
      }
      return Response.json({ code: '42501' }, { status: 401 });
    });
    expect(results.filter((check) => !check.ok).map((check) => check.name)).toEqual([
      'food_logs(entry_name)', 'saved_food_combinations(id)', 'workout_sessions(energy_kcal,energy_weight_kg,energy_rule_version)',
      'session_exercise_energy(session_id,kcal)', 'barcode_cache(code)', 'barcode_request_budget(id)', 'barcode API route',
    ]);
  });
  it('accepts an updated schema without asking for access to private rows', async () => {
    const results = await inspectDeployment(config, async (url) => url.endsWith('/openapi.json')
      ? Response.json({ paths: { '/api/v1/nutrition/barcode/{code}': {} } })
      : Response.json({ code: '42501' }, { status: 401 }));
    expect(results.every((check) => check.ok)).toBe(true);
  });
  it('does not treat an invalid key or gateway failure as proof of a schema', async () => {
    const results = await inspectDeployment(config, async () => Response.json({ message: 'Unauthorized' }, { status: 401 }));
    expect(results.every((check) => !check.ok)).toBe(true);
  });
});
