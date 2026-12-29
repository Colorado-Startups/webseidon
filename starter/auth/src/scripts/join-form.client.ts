// Progressive-enhancement handler for the home page #join form.
// Triggers zero network requests on page load.

import { mountTurnstileIfConfigured } from './turnstile';

function setStatus(el: HTMLElement | null, kind: 'ok' | 'error', message: string): void {
  if (!el) return;
  el.dataset.kind = kind;
  el.textContent = message;
  el.hidden = false;
}

export function initJoinForm(): void {
  const form = document.querySelector('[data-join-form]');
  if (!(form instanceof HTMLFormElement)) return;

  const statusEl = form.querySelector('[data-form-status]');
  const status = statusEl instanceof HTMLElement ? statusEl : null;
  const turnstileBox = form.querySelector('[data-turnstile-site-key]');
  const turnstile = mountTurnstileIfConfigured(turnstileBox instanceof HTMLElement ? turnstileBox : null);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn instanceof HTMLButtonElement) submitBtn.disabled = true;

    const data = new FormData(form);
    const passwordRaw = String(data.get('password') ?? '');
    const payload: Record<string, unknown> = {
      email: String(data.get('email') ?? ''),
      display_name: String(data.get('display_name') ?? ''),
      newsletter_opt_in: data.get('newsletter_opt_in') === 'true',
      consent_terms: data.get('consent_terms') === 'true',
      consent_privacy: data.get('consent_privacy') === 'true',
      website_hp: String(data.get('website_hp') ?? ''),
      source_channel: 'home_join',
    };
    if (passwordRaw) payload.password = passwordRaw;
    const token = turnstile.getToken();
    if (token) payload.turnstile_token = token;

    try {
      const res = await fetch('/api/auth/join', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        const msg =
          err.error === 'verification'
            ? 'Bot verification failed. Please complete the check and try again.'
            : err.error === 'rate-limit'
              ? 'Too many attempts. Please wait a minute and try again.'
              : err.error === 'unavailable'
                ? 'Account registration is not configured yet on this site.'
                : 'Check your email, password (10+ characters if set), and consent boxes.';
        setStatus(status, 'error', msg);
        turnstile.reset();
        return;
      }
      form.reset();
      turnstile.reset();
      setStatus(
        status,
        'ok',
        'Request received. If eligible, check your inbox for a one-time verification or sign-in link.',
      );
    } catch {
      setStatus(status, 'error', 'Network error. Please try again.');
    } finally {
      if (submitBtn instanceof HTMLButtonElement) submitBtn.disabled = false;
    }
  });
}
