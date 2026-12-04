import { getDatabase } from './database';

// Valores pequeños que deben sobrevivir al cierre de la app (por ejemplo, la hora de acostarse pendiente).
export async function readValue(key: string): Promise<string | null> {
  const row = await (await getDatabase()).getFirstAsync<{ value: string }>('SELECT value FROM key_values WHERE key = ?', key);
  return row?.value ?? null;
}

export async function writeValue(key: string, value: string | null): Promise<void> {
  const db = await getDatabase();
  if (value === null) await db.runAsync('DELETE FROM key_values WHERE key = ?', key);
  else await db.runAsync('INSERT OR REPLACE INTO key_values (key, value) VALUES (?, ?)', key, value);
}

// Borra todos los valores; se usa al entrar otra cuenta o al cerrar sesión (RNF-05).
export async function clearValues(): Promise<void> {
  await (await getDatabase()).runAsync('DELETE FROM key_values');
}
