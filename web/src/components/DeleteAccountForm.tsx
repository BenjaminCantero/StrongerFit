import { createClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { API_URL, CONTACT_EMAIL, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import { requestAccountDeletion, type DeleteResult } from '../lib/delete-account';
import { formatDate } from '../lib/format-date';

const MESSAGES: Record<Exclude<DeleteResult, { ok: true }>['reason'], string> = {
  credentials: 'Correo o contraseña incorrectos. Si aún no confirmaste tu correo, revisa tu bandeja de entrada.',
  network: 'No hay conexión. Inténtalo de nuevo.',
  server: `No pudimos completar la solicitud. Inténtalo más tarde o escríbenos a ${CONTACT_EMAIL}.`,
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Isla React: única parte del sitio con JS. La sesión vive solo en memoria y se cierra al terminar.
export default function DeleteAccountForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirmed?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [scheduledFor, setScheduledFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Al terminar, el foco pasa al resultado para que se lea la fecha de eliminación.
  useEffect(() => {
    if (scheduledFor) resultRef.current?.focus();
  }, [scheduledFor]);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = {
      email: EMAIL.test(email.trim()) ? undefined : 'Ingresa un correo válido.',
      password: !password ? 'Ingresa tu contraseña.' : password.length > 72 ? 'La contraseña tiene como máximo 72 caracteres.' : undefined,
      confirmed: confirmed ? undefined : 'Marca la casilla para confirmar.',
    };
    setErrors(found);
    if (found.email || found.password || found.confirmed) {
      (found.email ? emailRef : found.password ? passwordRef : confirmRef).current?.focus();
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const auth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      }).auth;
      const result = await requestAccountDeletion({ auth, fetch: globalThis.fetch.bind(globalThis), apiUrl: API_URL }, email, password);
      if (result.ok) setScheduledFor(result.scheduledFor);
      else setFailure(MESSAGES[result.reason]);
    } catch {
      setFailure(MESSAGES.server);
    } finally {
      setBusy(false);
      setPassword('');
    }
  }

  if (scheduledFor) {
    return (
      <div className="result" role="status" tabIndex={-1} ref={resultRef}>
        <p><strong>Listo.</strong> Tu cuenta se eliminará el {formatDate(scheduledFor)}.</p>
        <p>Si cambias de opinión, inicia sesión en la app antes de esa fecha o escríbenos a {CONTACT_EMAIL}.</p>
      </div>
    );
  }

  return (
    <form className="delete-form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="del-email">Correo electrónico</label>
        <input id="del-email" ref={emailRef} type="email" autoComplete="email" value={email} maxLength={254}
          aria-invalid={!!errors.email} aria-describedby={errors.email ? 'del-email-error' : undefined}
          onChange={(e) => setEmail(e.target.value)} />
        {errors.email && <p id="del-email-error" className="field-error">{errors.email}</p>}
      </div>
      <div className="field">
        <label htmlFor="del-password">Contraseña</label>
        <input id="del-password" ref={passwordRef} type="password" autoComplete="current-password" value={password}
          aria-invalid={!!errors.password} aria-describedby={errors.password ? 'del-password-error' : undefined}
          onChange={(e) => setPassword(e.target.value)} />
        {errors.password && <p id="del-password-error" className="field-error">{errors.password}</p>}
      </div>
      <div className="check">
        <input id="del-confirm" ref={confirmRef} type="checkbox" checked={confirmed}
          aria-invalid={!!errors.confirmed} aria-describedby={errors.confirmed ? 'del-confirm-error' : undefined}
          onChange={(e) => setConfirmed(e.target.checked)} />
        <label htmlFor="del-confirm">Entiendo que mi cuenta y todos mis datos se eliminarán en 4 días.</label>
      </div>
      {errors.confirmed && <p id="del-confirm-error" className="field-error">{errors.confirmed}</p>}
      {failure && <p className="form-error" role="alert">{failure}</p>}
      <button className="btn btn-dark" type="submit" disabled={busy}>{busy ? 'Un momento…' : 'Eliminar mi cuenta'}</button>
    </form>
  );
}
