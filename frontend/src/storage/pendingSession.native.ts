import { getDatabase } from './database';

// Sesión terminada sin confirmar por el servidor. Misma tabla que el borrador, otra clave.
const KEY = 'pending';

export async function readPendingSession(): Promise<string | null> {
  const row = await (await getDatabase()).getFirstAsync<{ payload: string }>('SELECT payload FROM session_drafts WHERE id = ?', KEY);
  return row?.payload ?? null;
}

export async function writePendingSession(payload: string): Promise<void> {
  await (await getDatabase()).runAsync('INSERT OR REPLACE INTO session_drafts (id, payload, updated_at) VALUES (?, ?, ?)', KEY, payload, new Date().toISOString());
}

export async function clearPendingSession(): Promise<void> {
  await (await getDatabase()).runAsync('DELETE FROM session_drafts WHERE id = ?', KEY);
}
