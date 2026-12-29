// Client controller for the 6-tab /account/ portal.
// Gated strictly on cs_logged_in=1 (unless redeeming a one-time ?verify=,
// ?magic=, or ?reset= email link), so anonymous visitors trigger 0 Worker calls.

import { clearLoggedInCookie, hasLoggedInCookie } from './account-slot';
import { initAccountTabs } from './account-tabs';
import { initSecurityTab } from './security-tab.client';

interface SafeMember {
  id: string;
  email: string;
  display_name: string | null;
  company: string | null;
  role: string | null;
  region: string | null;
  bio: string | null;
  website_url: string | null;
  linkedin_url: string | null;
  email_verified: boolean;
  has_password: boolean;
  created_at: string;
  last_login_at: string | null;
}

interface SettingsPayload {
  email: string;
  display_name: string | null;
  profile_visibility: 'private' | 'community';
  has_password: boolean;
  email_verified: boolean;
  created_at: string;
  last_login_at: string | null;
}

interface LinkedOAuthIdentity {
  id: string;
  provider: string;
  username: string | null;
  email: string | null;
  email_verified: boolean;
  ai_client_id: string | null;
  created_at: string;
}

interface PreferencesPayload {
  newsletter_opt_in: boolean;
  product_updates_opt_in: boolean;
  events_opt_in: boolean;
  profile_visibility: 'private' | 'community';
  suppressed: boolean;
}

interface QuestEntry {
  quest_id: string;
  completed_at: string;
}

interface SessionEntry {
  session_id: string;
  is_current: boolean;
  created_at: string;
  expires_at: string;
  last_seen_at: string;
}

function setFeedback(el: Element | null, kind: 'ok' | 'error', text: string): void {
  if (!(el instanceof HTMLElement)) return;
  el.dataset.kind = kind;
  el.textContent = text;
  el.hidden = false;
}

function clearFeedback(el: Element | null): void {
  if (!(el instanceof HTMLElement)) return;
  el.hidden = true;
  el.textContent = '';
}

function setText(root: ParentNode, selector: string, value: string): void {
  const el = root.querySelector(selector);
  if (el) el.textContent = value;
}

function setInputValue(form: ParentNode, selector: string, value: string | null | undefined): void {
  const el = form.querySelector(selector);
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    el.value = value ?? '';
  }
}

function setCheckbox(form: ParentNode, selector: string, checked: boolean): void {
  const el = form.querySelector(selector);
  if (el instanceof HTMLInputElement) el.checked = checked;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Not yet';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString();
}

function showGuest(root: HTMLElement, notice?: string): void {
  const guest = root.querySelector('[data-account-guest]');
  const shell = root.querySelector('[data-account-shell]');
  const tokenPanel = root.querySelector('[data-account-token-flow]');
  if (guest instanceof HTMLElement) guest.hidden = false;
  if (shell instanceof HTMLElement) shell.hidden = true;
  if (tokenPanel instanceof HTMLElement) tokenPanel.hidden = true;
  if (notice) {
    setFeedback(root.querySelector('[data-guest-notice]'), 'ok', notice);
  }
}

function renderOAuthList(listEl: Element | null, identities: LinkedOAuthIdentity[]): void {
  if (!listEl) return;
  listEl.replaceChildren();
  if (identities.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = 'No linked external sign-in or AI identities yet.';
    listEl.appendChild(empty);
    return;
  }
  for (const item of identities) {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = item.ai_client_id ? `${item.provider} (${item.ai_client_id})` : item.provider;
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = [
      item.username || item.email || 'Connected identity',
      `linked ${formatDate(item.created_at)}`,
    ].join(' | ');
    li.append(title, meta);
    listEl.appendChild(li);
  }
}

function renderQuestsList(listEl: Element | null, quests: QuestEntry[]): void {
  if (!listEl) return;
  listEl.replaceChildren();
  if (quests.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = 'No completed quests recorded yet.';
    listEl.appendChild(empty);
    return;
  }
  for (const q of quests) {
    const li = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = q.quest_id;
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = `Completed ${formatDate(q.completed_at)}`;
    li.append(title, meta);
    listEl.appendChild(li);
  }
}

function renderSessionsList(
  listEl: Element | null,
  sessions: SessionEntry[],
  onRevoke: (sessionId: string) => void,
): void {
  if (!listEl) return;
  listEl.replaceChildren();
  if (sessions.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = 'No active sessions found.';
    listEl.appendChild(empty);
    return;
  }
  for (const session of sessions) {
    const li = document.createElement('li');
    li.className = 'acct-session-row';

    const info = document.createElement('div');
    info.className = 'acct-session-info';
    const title = document.createElement('strong');
    title.textContent = session.is_current ? 'Current session' : `Session ${session.session_id}`;
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = `Last active ${formatDate(session.last_seen_at)} | Expires ${formatDate(session.expires_at)}`;
    info.append(title, meta);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--stone';
    btn.textContent = session.is_current ? 'Sign out' : 'Revoke';
    btn.addEventListener('click', () => onRevoke(session.session_id));

    li.append(info, btn);
    listEl.appendChild(li);
  }
}

async function handleTokenFlow(root: HTMLElement): Promise<'none' | 'verified' | 'reset'> {
  const params = new URLSearchParams(window.location.search);
  const verifyToken = params.get('verify');
  const magicToken = params.get('magic');
  const resetToken = params.get('reset');

  if (!verifyToken && !magicToken && !resetToken) return 'none';

  const guest = root.querySelector('[data-account-guest]');
  const shell = root.querySelector('[data-account-shell]');
  const panel = root.querySelector('[data-account-token-flow]');
  const statusEl = root.querySelector('[data-token-status]');
  const resetForm = root.querySelector('[data-form="token-reset"]');
  const loginAction = root.querySelector('[data-token-login-link]');

  if (guest instanceof HTMLElement) guest.hidden = true;
  if (shell instanceof HTMLElement) shell.hidden = true;
  if (panel instanceof HTMLElement) panel.hidden = false;

  // Strip sensitive token parameters from the address bar immediately.
  try {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
  } catch {
    // Ignore history restrictions.
  }

  if (resetToken) {
    if (resetForm instanceof HTMLFormElement) {
      resetForm.hidden = false;
      const resetStatus = resetForm.querySelector('[data-reset-status]');
      resetForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearFeedback(resetStatus);
        const data = new FormData(resetForm);
        const res = await fetch('/api/auth/reset', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ token: resetToken, password: String(data.get('password') ?? '') }),
        });
        if (!res.ok) {
          setFeedback(resetStatus, 'error', 'This reset link is invalid or expired. Request a new one from /login/.');
          return;
        }
        resetForm.hidden = true;
        clearLoggedInCookie();
        setFeedback(statusEl, 'ok', 'Password updated. All previous sessions have been signed out.');
        if (loginAction instanceof HTMLElement) loginAction.hidden = false;
      });
    }
    return 'reset';
  }

  const token = verifyToken || magicToken || '';
  const purpose = verifyToken ? 'verify_email' : 'magic_login';
  setFeedback(statusEl, 'ok', 'Confirming your one-time link...');
  try {
    const res = await fetch('/api/auth/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, purpose }),
    });
    if (!res.ok) {
      setFeedback(statusEl, 'error', 'This link is invalid or expired. Request a fresh link on /login/.');
      if (loginAction instanceof HTMLElement) loginAction.hidden = false;
      return 'reset';
    }
    if (panel instanceof HTMLElement) panel.hidden = true;
    return 'verified';
  } catch {
    setFeedback(statusEl, 'error', 'Network error while verifying your link. Please try again.');
    if (loginAction instanceof HTMLElement) loginAction.hidden = false;
    return 'reset';
  }
}

export async function initAccountPortal(): Promise<void> {
  const root = document.querySelector('[data-account-portal]');
  if (!(root instanceof HTMLElement)) return;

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

  const tokenOutcome = await handleTokenFlow(root);
  if (tokenOutcome === 'reset') return;

  // Strict cs_logged_in=1 gate: anonymous visitors make 0 /api/auth/me calls.
  if (tokenOutcome !== 'verified' && !hasLoggedInCookie()) {
    showGuest(root);
    return;
  }

  let member: SafeMember;
  try {
    const meRes = await fetch('/api/auth/me', { headers: { accept: 'application/json' } });
    if (meRes.status === 401) {
      clearLoggedInCookie();
      showGuest(root);
      return;
    }
    if (!meRes.ok) {
      showGuest(root, 'Unable to reach your account service right now.');
      return;
    }
    const meData = (await meRes.json()) as { member: SafeMember };
    member = meData.member;
  } catch {
    showGuest(root, 'Network error while loading your account.');
    return;
  }

  const guest = root.querySelector('[data-account-guest]');
  const shell = root.querySelector('[data-account-shell]');
  if (guest instanceof HTMLElement) guest.hidden = true;
  if (shell instanceof HTMLElement) shell.hidden = false;

  const hydrateMemberBar = (m: { display_name: string | null; email: string; email_verified: boolean }) => {
    setText(root, '[data-member-name]', m.display_name || 'Member');
    setText(root, '[data-member-email]', m.email);
    setText(root, '[data-member-verified]', m.email_verified ? 'Email verified' : 'Verification pending');
  };
  hydrateMemberBar(member);

  const tabsController = initAccountTabs(root);

  // Fill site Streamable HTTP /mcp URL for the AI Apps tab.
  const mcpUrlEl = root.querySelector('[data-site-mcp-url]');
  const mcpUrl = `${window.location.origin}/mcp`;
  if (mcpUrlEl) mcpUrlEl.textContent = mcpUrl;
  const copyMcpBtn = root.querySelector('[data-copy-mcp]');
  if (copyMcpBtn instanceof HTMLButtonElement) {
    copyMcpBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(mcpUrl);
        copyMcpBtn.textContent = 'Copied';
      } catch {
        copyMcpBtn.textContent = 'Copy manually';
      }
    });
  }

  // Shortcut link inside Security tab jumps to Privacy & Sessions.
  const jumpSessions = root.querySelector('[data-jump-tab="privacy"]');
  if (jumpSessions instanceof HTMLButtonElement && tabsController) {
    jumpSessions.addEventListener('click', () => {
      tabsController.selectTab('privacy', { focus: true, updateHash: true });
    });
  }

  // Sign out button.
  const signOutBtn = root.querySelector('[data-sign-out]');
  if (signOutBtn instanceof HTMLButtonElement) {
    signOutBtn.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      clearLoggedInCookie();
      window.location.assign('/login/?stay=1');
    });
  }

  // Hydrate Settings + OAuth identities, Profile, Preferences, Quests, and Sessions.
  const loadSettings = async () => {
    const res = await fetch('/api/account/settings');
    if (!res.ok) return;
    const data = (await res.json()) as { settings: SettingsPayload; oauth_identities: LinkedOAuthIdentity[] };
    const s = data.settings;
    hydrateMemberBar(s);
    setText(root, '[data-security-password-status]', s.has_password ? 'Password enabled' : 'Passwordless (email link)');
    setInputValue(root, '#settings-display-name', s.display_name);
    const visRadio = root.querySelector(`input[name="settings_visibility"][value="${s.profile_visibility}"]`);
    if (visRadio instanceof HTMLInputElement) visRadio.checked = true;
    const currentPwField = root.querySelector('[data-current-password-field]');
    if (currentPwField instanceof HTMLElement) currentPwField.hidden = !s.has_password;
    const resendRow = root.querySelector('[data-verify-resend-row]');
    if (resendRow instanceof HTMLElement) resendRow.hidden = s.email_verified;
    renderOAuthList(root.querySelector('[data-oauth-list]'), data.oauth_identities ?? []);
  };

  const loadProfile = async () => {
    const res = await fetch('/api/account/profile');
    if (!res.ok) return;
    const data = (await res.json()) as { profile: SafeMember };
    const p = data.profile;
    setInputValue(root, '#profile-display-name', p.display_name);
    setInputValue(root, '#profile-company', p.company);
    setInputValue(root, '#profile-role', p.role);
    setInputValue(root, '#profile-region', p.region);
    setInputValue(root, '#profile-bio', p.bio);
    setInputValue(root, '#profile-website', p.website_url);
    setInputValue(root, '#profile-linkedin', p.linkedin_url);
  };

  const loadPreferences = async () => {
    const res = await fetch('/api/account/preferences');
    if (!res.ok) return;
    const data = (await res.json()) as { preferences: PreferencesPayload };
    const prefs = data.preferences;
    setCheckbox(root, '#pref-newsletter', prefs.newsletter_opt_in);
    setCheckbox(root, '#pref-product', prefs.product_updates_opt_in);
    setCheckbox(root, '#pref-events', prefs.events_opt_in);
    const suppNote = root.querySelector('[data-suppression-note]');
    if (suppNote instanceof HTMLElement) suppNote.hidden = !prefs.suppressed;
  };

  const loadQuests = async () => {
    const res = await fetch('/api/account/quests');
    if (!res.ok) return;
    const data = (await res.json()) as { quests: QuestEntry[] };
    renderQuestsList(root.querySelector('[data-quests-list]'), data.quests ?? []);
  };

  const loadSessions = async () => {
    const res = await fetch('/api/account/sessions');
    if (!res.ok) return;
    const data = (await res.json()) as { sessions: SessionEntry[] };
    renderSessionsList(root.querySelector('[data-sessions-list]'), data.sessions ?? [], async (sessionId) => {
      const rev = await fetch('/api/account/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'revoke', session_id: sessionId }),
      });
      if (!rev.ok) {
        setFeedback(root.querySelector('[data-sessions-status]'), 'error', 'Could not revoke session.');
        return;
      }
      const body = (await rev.json()) as { signed_out?: boolean };
      if (body.signed_out) {
        clearLoggedInCookie();
        window.location.assign('/login/?stay=1');
        return;
      }
      setFeedback(root.querySelector('[data-sessions-status]'), 'ok', 'Session revoked.');
      await loadSessions();
    });
  };

  const securityTab = initSecurityTab(root);

  await Promise.all([
    loadSettings(),
    loadProfile(),
    loadPreferences(),
    loadQuests(),
    loadSessions(),
    securityTab.hydrate(),
  ]);

  // Wire Settings form.
  const settingsForm = root.querySelector('[data-form="settings"]');
  if (settingsForm instanceof HTMLFormElement) {
    settingsForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = settingsForm.querySelector('[data-form-status]');
      clearFeedback(status);
      const data = new FormData(settingsForm);
      const res = await fetch('/api/account/settings', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          display_name: String(data.get('display_name') ?? ''),
          profile_visibility: String(data.get('settings_visibility') ?? 'private'),
        }),
      });
      if (!res.ok) {
        setFeedback(status, 'error', 'Could not save account settings.');
        return;
      }
      const saved = (await res.json()) as { settings?: SettingsPayload };
      if (saved.settings) {
        setInputValue(root, '#profile-display-name', saved.settings.display_name);
      }
      setFeedback(status, 'ok', 'Settings saved.');
      await loadSettings();
    });
  }

  // Wire Resend verification button.
  const resendBtn = root.querySelector('[data-resend-verify]');
  if (resendBtn instanceof HTMLButtonElement) {
    resendBtn.addEventListener('click', async () => {
      const status = root.querySelector('[data-settings-verify-status]');
      const res = await fetch('/api/account/settings', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ resend_verification: true }),
      });
      setFeedback(
        status,
        res.ok ? 'ok' : 'error',
        res.ok ? 'Verification email queued.' : 'Unable to send verification email right now.',
      );
    });
  }

  // Wire Password update form.
  const passwordForm = root.querySelector('[data-form="password-update"]');
  if (passwordForm instanceof HTMLFormElement) {
    passwordForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = passwordForm.querySelector('[data-form-status]');
      clearFeedback(status);
      const data = new FormData(passwordForm);
      const currentPassword = String(data.get('current_password') ?? '');
      const newPassword = String(data.get('new_password') ?? '');
      const payload: Record<string, string> = { new_password: newPassword };
      if (currentPassword) payload.current_password = currentPassword;
      const res = await fetch('/api/account/settings', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setFeedback(status, 'error', 'Could not update password. Check your current password and use 10+ characters.');
        return;
      }
      passwordForm.reset();
      setFeedback(status, 'ok', 'Password updated. Other sessions were signed out.');
      await Promise.all([loadSettings(), loadSessions()]);
    });
  }

  // Wire Profile form.
  const profileForm = root.querySelector('[data-form="profile"]');
  if (profileForm instanceof HTMLFormElement) {
    profileForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = profileForm.querySelector('[data-form-status]');
      clearFeedback(status);
      const data = new FormData(profileForm);
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          display_name: String(data.get('display_name') ?? ''),
          company: String(data.get('company') ?? ''),
          role: String(data.get('role') ?? ''),
          region: String(data.get('region') ?? ''),
          bio: String(data.get('bio') ?? ''),
          website_url: String(data.get('website_url') ?? ''),
          linkedin_url: String(data.get('linkedin_url') ?? ''),
        }),
      });
      if (!res.ok) {
        setFeedback(status, 'error', 'Could not save profile. Ensure URLs start with https:// or http://.');
        return;
      }
      setFeedback(status, 'ok', 'Profile saved.');
      await loadSettings();
    });
  }

  // Wire Preferences form.
  const prefsForm = root.querySelector('[data-form="preferences"]');
  if (prefsForm instanceof HTMLFormElement) {
    prefsForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = prefsForm.querySelector('[data-form-status]');
      clearFeedback(status);
      const data = new FormData(prefsForm);
      const res = await fetch('/api/account/preferences', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          newsletter_opt_in: data.get('newsletter_opt_in') === 'true',
          product_updates_opt_in: data.get('product_updates_opt_in') === 'true',
          events_opt_in: data.get('events_opt_in') === 'true',
        }),
      });
      if (!res.ok) {
        setFeedback(status, 'error', 'Could not save preferences.');
        return;
      }
      setFeedback(status, 'ok', 'Preferences saved.');
      await loadPreferences();
    });
  }

  // Wire Revoke other sessions button.
  const revokeOthersBtn = root.querySelector('[data-revoke-others]');
  if (revokeOthersBtn instanceof HTMLButtonElement) {
    revokeOthersBtn.addEventListener('click', async () => {
      const res = await fetch('/api/account/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'revoke_others' }),
      });
      setFeedback(
        root.querySelector('[data-sessions-status]'),
        res.ok ? 'ok' : 'error',
        res.ok ? 'Signed out all other sessions.' : 'Could not revoke other sessions.',
      );
      if (res.ok) await loadSessions();
    });
  }

  // Wire Data Export download button.
  const exportBtn = root.querySelector('[data-export-account]');
  if (exportBtn instanceof HTMLButtonElement) {
    exportBtn.addEventListener('click', async () => {
      const status = root.querySelector('[data-export-status]');
      const res = await fetch('/api/account/export');
      if (!res.ok) {
        setFeedback(status, 'error', 'Could not generate export.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'account-export.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback(status, 'ok', 'Account export downloaded.');
    });
  }

  // Wire native <dialog> delete account confirmation.
  const deleteOpenBtn = root.querySelector('[data-delete-open]');
  const deleteDialog = root.querySelector('[data-delete-dialog]');
  const deleteConfirmForm = root.querySelector('[data-form="delete-confirm"]');
  if (deleteOpenBtn instanceof HTMLButtonElement && deleteDialog instanceof HTMLDialogElement) {
    deleteOpenBtn.addEventListener('click', () => {
      deleteDialog.showModal();
    });
  }
  if (deleteConfirmForm instanceof HTMLFormElement) {
    deleteConfirmForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(deleteConfirmForm);
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ suppress_email: data.get('suppress_email') === 'true' }),
      });
      if (!res.ok) {
        setFeedback(root.querySelector('[data-delete-status]'), 'error', 'Could not delete account.');
        return;
      }
      clearLoggedInCookie();
      window.location.assign('/?deleted=1');
    });
  }
}
