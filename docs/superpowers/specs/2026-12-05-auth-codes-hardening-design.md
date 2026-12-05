# Accounts: email codes for sign-up and password recovery, and Auth hardening

Date: 2026-12-05
Status: approved in brainstorming

## Problem

- Password recovery is broken end to end. `submitAuth('reset')` calls
  `resetPasswordForEmail(email)` without `redirectTo`. The email link lands on `site_url`
  (`http://127.0.0.1:3000` locally), and the app has no screen to set a new password and
  does not handle the link.
- Sign-up confirmation uses a link that, after confirming, lands on the same broken
  `site_url`. The user then has to go back to the app and sign in by hand.
- Auth settings are weak: the server minimum password is 6 while the app asks for 8; there
  are no complexity rules; `secure_password_change = false`; codes live 1 hour; local
  `enable_confirmations = false`. The Supabase security advisor reports leaked-password
  protection (HaveIBeenPwned) disabled on the remote project.

Already fine and out of scope: session in `SecureStore` with PKCE, refresh token rotation,
RLS on every table, `security definer` functions with a fixed `search_path`, API with
`secureHeaders` / `bodyLimit` / CORS and token check on `/v1/me`, account deletion with
password re-entry and 4-day grace. The advisor's 3 "security definer executable" warnings
(`cancel_account_deletion`, `has_health_consent`, `has_health_risk`) are intentional: the
app calls them and they only read the caller's own data.

## Goal

Both flows work entirely inside the app with a 6-digit code from the email, and the server
enforces the same password rules the app shows.

## A. Flows

**Sign-up**

1. Email + password + confirm (as today).
2. `signUp` returns no session (confirmations on) → the screen switches to
   `verify-signup`: "Te enviamos un código de 6 dígitos a <email>".
3. The user types the code → `verifyOtp({ email, token, type: 'email' })` → session →
   normal flow. A pending onboarding made without an account is saved by
   `useFinishPendingOnboarding`, unchanged.
4. "Reenviar código" is enabled 60 s after each send (`auth.resend({ type: 'signup', email })`).

**Password recovery**

1. `reset-request`: email → `resetPasswordForEmail(email)` → always the same neutral
   message ("Si existe una cuenta con ese correo, te enviamos un código.") and move to
   `reset-verify`.
2. `reset-verify`: code + new password + repeat, on one screen.
   `completePasswordReset` runs `verifyOtp({ email, token, type: 'recovery' })`, then
   `updateUser({ password })`.
3. On success the user is signed in with the new password and lands on Inicio.
4. "Reenviar código" with the same 60 s timer (calls `resetPasswordForEmail` again).

No message ever reveals whether an email has an account. "Usar otro correo" goes back to
the first step of each flow.

## B. Session lock during recovery

`verifyOtp` creates a session and fires `SIGNED_IN` before the password is updated. If that
session were published, the root `Stack.Protected` guards would leave the signed-out
routes, unmount the recovery screen, and drop the user on Inicio without a new password.

- `auth.ts` keeps a module-level `authLock` (a counter or flag) with `holdSession()` /
  `releaseSession()`.
- `useAuthSession` ignores `onAuthStateChange` events while the lock is held.
- `completePasswordReset`: hold → `verifyOtp` → `updateUser`.
  - `verifyOtp` consumes the code, so a failed `updateUser` (weak, leaked or same
    password) keeps the lock and the unpublished recovery session, and returns the error.
    The screen stays mounted; the next submit with a new password skips `verifyOtp` and
    retries only `updateUser`.
  - On success: release, then publish the current session (`getSession()`) so the guards
    move to the app.
  - If `verifyOtp` fails, or the user leaves the screen ("Usar otro correo", back, unmount)
    while a recovery session is held: `signOut({ scope: 'local' })` and release, so no
    half-finished recovery session survives.
- Every exit path releases the lock (`finally` plus the screen's unmount cleanup).

Sign-up verification needs no lock: arriving signed in is the desired outcome.

## C. App changes

- `features/account/domain.ts`
  - `AuthMode` gains `verify-signup`, `reset-verify`; `reset` is renamed `reset-request`.
  - `validateAuth` validates the code (exactly 6 digits after trimming spaces) and, in
    `reset-verify`, the new password with the same rules as sign-up.
  - Password rule shown and checked: at least 8 characters with letters and digits
    (`MIN_PASSWORD = 8`, plus one letter and one digit).
  - `authErrorMessage` maps new codes: `otp_expired`, which Supabase returns for both expired
    and wrong codes ("El código no es válido o venció. Revísalo o pide uno nuevo."),
    `over_email_send_rate_limit` ("Enviamos demasiados correos. Espera unos
    minutos."), `same_password`, `weak_password` with `reasons` including `pwned` ("Esa
    contraseña apareció en filtraciones públicas. Elige otra.").
- `features/account/auth.ts`: `verifySignupCode`, `resendCode(kind, email)`,
  `requestPasswordReset`, `completePasswordReset`, the session lock, and the
  `useAuthSession` change.
- `features/account/components/CodeField.tsx`: one text input, `keyboardType="number-pad"`,
  `textContentType="oneTimeCode"`, `autoComplete="one-time-code"`, `maxLength={6}`, with a
  visible label and error. It strips non-digits on paste.
- `features/account/AuthScreen.tsx`: renders the two new modes, the resend timer and
  "Usar otro correo". Tabs stay hidden outside `signin` / `signup`.
- The pending-onboarding email binding at sign-up is unchanged.

## D. Server configuration

Versioned in `backend/supabase/config.toml` and applied locally by `supabase start`:

```toml
[auth]
minimum_password_length = 8
password_requirements = "letters_digits"

[auth.email]
enable_confirmations = true
secure_password_change = true
max_frequency = "60s"
otp_length = 6
otp_expiry = 900

[auth.email.template.confirmation]
subject = "Tu código de StrongerFit"
content_path = "./supabase/templates/confirmation.html"

[auth.email.template.recovery]
subject = "Recupera tu acceso a StrongerFit"
content_path = "./supabase/templates/recovery.html"
```

- Templates in Spanish under `backend/supabase/templates/`, showing `{{ .Token }}` large
  and no link. They say the code expires in 15 minutes and that the email can be ignored
  if the user did not ask for it.
- Remote project (`xwzpdaiaxmkcnepqxcky`): the CLI is not linked today. A step list goes
  in `docs/operations/auth.md`: link the CLI, `supabase config push`, check the templates
  in the dashboard, and turn on leaked-password protection (Auth → Providers → Email; it
  requires the Pro plan). Pushing to the remote project only happens after the user
  confirms.

## E. Error handling

- Network failure in any step: "No hay conexión. Inténtalo de nuevo." and the form keeps its
  values.
- Resend before 60 s is blocked in the UI; a server `over_email_send_rate_limit` shows the
  rate-limit message and keeps the timer running.
- Wrong or expired code (one server code, `otp_expired`): field error under the code,
  password fields keep their values, "Reenviar código" stays visible.
- Rejected new password after a valid code: error under the password field; the code field
  is locked (already used) and only the password can be retried.

## F. Testing

- Unit (vitest, `frontend/src/features/account/*.test.ts`):
  - `validateAuth` for every mode, including code format and the letters-and-digits rule.
  - `authErrorMessage` for each new code.
  - `completePasswordReset` with a fake client: events during the lock are not published;
    an `updateUser` failure keeps the lock and the next call retries only `updateUser`;
    success publishes the session once; a `verifyOtp` failure or abandoning the screen signs
    out locally and releases the lock.
- Integration (`*.integration.test.ts`, local Supabase): read the code from Mailpit's API
  (port 54324) and run sign-up → verify → signed in, and recovery → verify → new password →
  sign in with it; the old password no longer works.
- Typecheck, lint and the full vitest suite.

## Out of scope (follow-ups)

- Own SMTP (Resend/SES). The built-in sender has a low hourly limit and may land in spam.
- Captcha on sign-up, sign-in and recovery.
- Changing password and email from Perfil.
- The paused machine-equipment design (2026-12-05 conversation) gets its own spec.
