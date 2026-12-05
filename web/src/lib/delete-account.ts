import { AccountDeletionSchema } from '@strongerfit/contracts';

// Eliminación de cuenta desde la web (Google Play exige poder pedirla sin la app). Mismo
// endpoint y mismo plazo de 4 días que la app. Las dependencias se inyectan para probarla.
export type AuthClient = {
  signInWithPassword(credentials: { email: string; password: string }): Promise<{
    data: { session: { access_token: string } | null };
    error: { code?: string; status?: number } | null;
  }>;
  signOut(options: { scope: 'local' }): Promise<unknown>;
};
export type DeleteResult =
  | { ok: true; scheduledFor: string }
  | { ok: false; reason: 'credentials' | 'network' | 'server' };
export type DeleteDeps = { auth: AuthClient; fetch: typeof fetch; apiUrl: string };

// Ambos casos dan el mismo mensaje, para no revelar si un correo tiene cuenta o está confirmado.
const CREDENTIAL_CODES = new Set(['invalid_credentials', 'email_not_confirmed']);
const fail = (reason: 'credentials' | 'network' | 'server'): DeleteResult => ({ ok: false, reason });

export async function requestAccountDeletion(deps: DeleteDeps, email: string, password: string): Promise<DeleteResult> {
  let signedIn = false;
  try {
    let result: Awaited<ReturnType<AuthClient['signInWithPassword']>>;
    try {
      result = await deps.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    } catch {
      return fail('network');
    }
    if (result.error) {
      // supabase-js no lanza si falla la red: devuelve AuthRetryableFetchError con status 0.
      if (result.error.status === 0) return fail('network');
      return fail(CREDENTIAL_CODES.has(result.error.code ?? '') ? 'credentials' : 'server');
    }
    const session = result.data.session;
    if (!session) return fail('server');
    signedIn = true;

    let response: Response;
    try {
      response = await deps.fetch(`${deps.apiUrl.replace(/\/$/, '')}/v1/me`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${session.access_token}` },
      });
    } catch {
      return fail('network');
    }
    if (response.status !== 202) return fail('server');
    const parsed = AccountDeletionSchema.safeParse(await response.json().catch(() => null));
    return parsed.success && parsed.data.status === 'pending'
      ? { ok: true, scheduledFor: parsed.data.scheduledFor }
      : fail('server');
  } finally {
    // Solo esta sesión en memoria: 'global' cerraría también la sesión de la app en el celular.
    if (signedIn) await deps.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }
}
