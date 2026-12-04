import { getDatabase } from './database';

// Un solo borrador: la sesión en curso, guardado en SQLite.
const KEY = 'current';

export async function readSessionDraft(): Promise<string | null> {
  const row = await (await getDatabase()).getFirstAsync<{ payload: string }>('SELECT payload FROM session_drafts WHERE id = ?', KEY);
  return row?.payload ?? null;
}

export async function writeSessionDraft(payload: string): Promise<void> {
  await (await getDatabase()).runAsync('INSERT OR REPLACE INTO session_drafts (id, payload, updated_at) VALUES (?, ?, ?)', KEY, payload, new Date().toISOString());
}

export async function clearSessionDraft(): Promise<void> {
  await (await getDatabase()).runAsync('DELETE FROM session_drafts WHERE id = ?', KEY);
}
