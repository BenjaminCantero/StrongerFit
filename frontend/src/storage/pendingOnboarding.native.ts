import { getDatabase } from './database';

// Perfil del onboarding hecho antes de crear la cuenta. Misma tabla que el borrador, otra clave
// (ni clearSessionDraft ni clearPendingSession lo tocan).
const KEY = 'pending-onboarding';

export async function readPendingOnboardingRaw(): Promise<string | null> {
  const row = await (await getDatabase()).getFirstAsync<{ payload: string }>('SELECT payload FROM session_drafts WHERE id = ?', KEY);
  return row?.payload ?? null;
}

export async function writePendingOnboardingRaw(payload: string): Promise<void> {
  await (await getDatabase()).runAsync('INSERT OR REPLACE INTO session_drafts (id, payload, updated_at) VALUES (?, ?, ?)', KEY, payload, new Date().toISOString());
}

export async function clearPendingOnboarding(): Promise<void> {
  await (await getDatabase()).runAsync('DELETE FROM session_drafts WHERE id = ?', KEY);
}
