import { describe, expect, it, vi } from 'vitest';
import { requestAccountDeletion, type AuthClient } from './delete-account';

const session = { access_token: 'tok' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

function setup(opts: {
  signIn?: Awaited<ReturnType<AuthClient['signInWithPassword']>> | Error;
  response?: Response | Error;
}) {
  const signIn = opts.signIn ?? { data: { session }, error: null };
  const auth = {
    signInWithPassword: vi.fn(async () => { if (signIn instanceof Error) throw signIn; return signIn; }),
    signOut: vi.fn(async () => ({ error: null })),
  };
  const response = opts.response ?? json(202, { status: 'pending', scheduledFor: '2026-12-09T15:00:00.000Z' });
  const fetch = vi.fn(async () => { if (response instanceof Error) throw response; return response; });
  const deps = { auth, fetch: fetch as unknown as typeof globalThis.fetch, apiUrl: 'https://api.test/' };
  return { auth, fetch, run: () => requestAccountDeletion(deps, '  Ana@Example.COM ', 'segura123') };
}

describe('requestAccountDeletion', () => {
  it('202 pendiente devuelve la fecha y usa el token', async () => {
    const { run, fetch, auth } = setup({});
    expect(await run()).toEqual({ ok: true, scheduledFor: '2026-12-09T15:00:00.000Z' });
    expect(fetch).toHaveBeenCalledWith('https://api.test/v1/me', {
      method: 'DELETE', headers: { Authorization: 'Bearer tok' },
    });
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('normaliza el correo', async () => {
    const { run, auth } = setup({});
    await run();
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'segura123' });
  });

  it.each(['invalid_credentials', 'email_not_confirmed'])('%s devuelve credentials sin llamar a la API', async (code) => {
    const { run, fetch, auth } = setup({ signIn: { data: { session: null }, error: { code, status: 400 } } });
    expect(await run()).toEqual({ ok: false, reason: 'credentials' });
    expect(fetch).not.toHaveBeenCalled();
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('otro error de Auth devuelve server', async () => {
    const { run } = setup({ signIn: { data: { session: null }, error: { code: 'over_request_rate_limit', status: 429 } } });
    expect(await run()).toEqual({ ok: false, reason: 'server' });
  });

  it('sin sesión y sin error devuelve server', async () => {
    const { run, auth } = setup({ signIn: { data: { session: null }, error: null } });
    expect(await run()).toEqual({ ok: false, reason: 'server' });
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('red caída en el inicio de sesión devuelve network (lanzado o status 0)', async () => {
    expect(await setup({ signIn: new Error('Failed to fetch') }).run()).toEqual({ ok: false, reason: 'network' });
    expect(await setup({ signIn: { data: { session: null }, error: { status: 0 } } }).run()).toEqual({ ok: false, reason: 'network' });
  });

  it('red caída en la API devuelve network y cierra la sesión', async () => {
    const { run, auth } = setup({ response: new Error('Failed to fetch') });
    expect(await run()).toEqual({ ok: false, reason: 'network' });
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['204', new Response(null, { status: 204 })],
    ['cuerpo inválido', json(202, { nope: true })],
    ['estado none', json(202, { status: 'none' })],
    ['no JSON', new Response('x', { status: 202 })],
    ['500', json(500, { error: 'boom' })],
  ])('%s devuelve server y cierra la sesión', async (_name, response) => {
    const { run, auth } = setup({ response });
    expect(await run()).toEqual({ ok: false, reason: 'server' });
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('un fallo de signOut no cambia el resultado', async () => {
    const { run, auth } = setup({});
    auth.signOut.mockRejectedValueOnce(new Error('x'));
    expect(await run()).toEqual({ ok: true, scheduledFor: '2026-12-09T15:00:00.000Z' });
  });
});
