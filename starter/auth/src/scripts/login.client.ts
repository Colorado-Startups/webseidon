// Client controller for /login/: switches between password, 1-click email link,
// account signup, and password reset modes with zero network calls on load.

import { hasLoggedInCookie } from './account-slot';
import { sanitizeReturnPath } from './account-tabs';
import { mountTurnstileIfConfigured } from './turnstile';

type LoginMode = 'password' | 'magic' | 'signup' | 'reset';

function setStatus(el: Element | null, kind: 'ok' | 'error', text: string): void {
  if (!(el instanceof HTMLElement)) return;
  el.dataset.kind = kind;
  el.textContent = text;
  el.hidden = false;
  el.focus();
}

function clearStatus(el: Element | null): void {
  if (!(el instanceof HTMLElement)) return;
  el.hidden = true;
  el.textContent = '';
}

function errorCopy(code: string | undefined): string {
  switch (code) {
    case 'invalid_credentials':
      return 'Invalid email or password, or your email is not verified yet.';
    case 'verification':
      return 'Bot verification failed. Please complete the check and try again.';
    case 'rate-limit':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'unavailable':
      return 'Sign-in is not configured yet on this site.';
    default:
      return 'Please check your input and try again.';
  }
}

export function initLoginPage(): void {
  const root = document.querySelector('[data-login-page]');
  if (!(root instanceof HTMLElement)) return;

  const params = new URLSearchParams(window.location.search);
  const nextPath = sanitizeReturnPath(params.get('next')) ?? '/account/';
  if (hasLoggedInCookie() && params.get('stay') !== '1') {
    const banner = root.querySelector('[data-login-banner]');
    if (banner instanceof HTMLElement) {
      banner.textContent = 'You already appear to be signed in. ';
      const link = document.createElement('a');
      link.href = nextPath;
      link.textContent = 'Go to your account';
      banner.appendChild(link);
      banner.hidden = false;
    }
  }

  const modeBtns = Array.from(root.querySelectorAll('[data-mode-btn]')).filter(
    (el): el is HTMLButtonElement => el instanceof HTMLButtonElement,
  );
  const panels = Array.from(root.querySelectorAll('[data-mode-panel]')).filter(
    (el): el is HTMLElement => el instanceof HTMLElement,
  );

  const selectMode = (mode: LoginMode, moveFocus = false) => {
    for (const btn of modeBtns) {
      btn.setAttribute('aria-pressed', btn.dataset.modeBtn === mode ? 'true' : 'false');
    }
    for (const panel of panels) {
      const match = panel.dataset.modePanel === mode;
      panel.hidden = !match;
      if (match && moveFocus) {
        const heading = panel.querySelector('h2');
        if (heading instanceof HTMLElement) heading.focus();
      }
    }
  };

  for (const btn of modeBtns) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.modeBtn as LoginMode | undefined;
      if (mode) selectMode(mode, true);
    });
  }
  for (const switcher of root.querySelectorAll('[data-switch-mode]')) {
    switcher.addEventListener('click', () => {
      const mode = (switcher as HTMLElement).dataset.switchMode as LoginMode | undefined;
      if (mode) selectMode(mode, true);
    });
  }

  const initialMode = params.get('mode');
  if (initialMode === 'magic' || initialMode === 'signup' || initialMode === 'reset') {
    selectMode(initialMode, false);
  }

  for (const toggle of root.querySelectorAll('[data-toggle-password]')) {
    if (!(toggle instanceof HTMLButtonElement)) continue;
    toggle.addEventListener('click', () => {
      const targetId = toggle.getAttribute('aria-controls');
      const input = targetId ? document.getElementById(targetId) : null;
      if (!(input instanceof HTMLInputElement)) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
      toggle.textContent = show ? 'Hide' : 'Show';
    });
  }

  const turnstileBox = root.querySelector('[data-turnstile-site-key]');
  const turnstile = mountTurnstileIfConfigured(turnstileBox instanceof HTMLElement ? turnstileBox : null);

  const wireForm = (
    formName: string,
    handler: (form: HTMLFormElement, status: Element | null) => Promise<void>,
  ) => {
    const form = root.querySelector(`[data-form="${formName}"]`);
    if (!(form instanceof HTMLFormElement)) return;
    const status = form.querySelector('[data-form-status]');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearStatus(status);
      const submit = form.querySelector('button[type="submit"]');
      if (submit instanceof HTMLButtonElement) submit.disabled = true;
      try {
        await handler(form, status);
      } catch {
        setStatus(status, 'error', 'Network error. Please try again.');
      } finally {
        if (submit instanceof HTMLButtonElement) submit.disabled = false;
      }
    });
  };

  wireForm('password', async (form, status) => {
    const data = new FormData(form);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mode: 'password',
        email: String(data.get('email') ?? ''),
        password: String(data.get('password') ?? ''),
      }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus(status, 'error', errorCopy(err.error));
      return;
    }
    window.location.assign(nextPath);
  });

  wireForm('magic', async (form, status) => {
    const data = new FormData(form);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'magic', email: String(data.get('email') ?? '') }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus(status, 'error', errorCopy(err.error));
      return;
    }
    setStatus(status, 'ok', 'If an account exists, a one-time sign-in link has been sent.');
    form.reset();
  });

  wireForm('reset', async (form, status) => {
    const data = new FormData(form);
    const res = await fetch('/api/auth/reset', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: String(data.get('email') ?? '') }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus(status, 'error', errorCopy(err.error));
      return;
    }
    setStatus(status, 'ok', 'If an account exists, a password reset link has been sent.');
    form.reset();
  });

  wireForm('signup', async (form, status) => {
    const data = new FormData(form);
    const payload: Record<string, unknown> = {
      display_name: String(data.get('display_name') ?? ''),
      email: String(data.get('email') ?? ''),
      password: String(data.get('password') ?? ''),
      newsletter_opt_in: data.get('newsletter_opt_in') === 'true',
      consent_terms: data.get('consent_terms') === 'true',
      consent_privacy: data.get('consent_privacy') === 'true',
      website_hp: String(data.get('website_hp') ?? ''),
      source_channel: 'login_signup',
    };
    const token = turnstile.getToken();
    if (token) payload.turnstile_token = token;

    const res = await fetch('/api/auth/join', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      setStatus(status, 'error', errorCopy(err.error));
      turnstile.reset();
      return;
    }
    turnstile.reset();
    form.reset();
    setStatus(
      status,
      'ok',
      'Check your inbox for a verification link to activate your account and sign in.',
    );
  });
}
