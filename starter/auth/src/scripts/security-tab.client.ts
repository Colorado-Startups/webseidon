// Client controller for /account/#security: Passkeys (COSE -49/-48/-50 + EdDSA/ES256),
// ML-KEM-768 encrypted TOTP authenticator app, and single-use recovery codes.
// Hydrated strictly after /api/auth/me succeeds so anonymous visitors trigger 0 calls.

import { renderQrSvgElement } from './qr-svg';
import {
  getPasskeyCapabilities,
  isWebAuthnSupported,
  labelCoseAlg,
  parseCreationOptions,
  serializeRegistrationCredential,
  signalAllAcceptedCredentialsSafe,
  signalUnknownCredentialSafe,
} from './webauthn-client';

interface SafePasskeyEntry {
  credential_id: string;
  cose_alg: number;
  post_quantum: boolean;
  nickname: string | null;
  aaguid: string | null;
  transports: string[];
  backup_eligible: boolean;
  backup_state: boolean;
  created_at: string;
  updated_at: string;
  last_used_at: string | null;
}

interface TotpStatusPayload {
  configured?: boolean;
  enabled?: boolean;
  pending?: boolean;
  verified_at?: string | null;
  algorithm?: string | null;
  digits?: number | null;
  period?: number | null;
  recovery_codes_remaining?: number;
  recovery_codes_total?: number;
  pq_token_signing?: boolean;
}

const SECURITY_ERRORS: Readonly<Record<string, string>> = {
  invalid: 'Please check your entry and try again.',
  invalid_code: 'That code did not match. Check your authenticator app or recovery code.',
  invalid_challenge: 'Your passkey setup request expired. Please try again.',
  already_enrolled: 'An authenticator app is already enabled on this account.',
  already_verified: 'Your authenticator app is already verified and active.',
  not_enrolled: 'No pending authenticator app setup was found.',
  last_login_method: 'Keep at least one sign-in method enabled before removing this factor.',
  conflict: 'This passkey is already registered.',
  not_found: 'That item could not be found.',
  'rate-limit': 'Too many attempts. Wait a minute and try again.',
  unavailable: 'This security feature is not configured on this environment yet.',
  unauthorized: 'Your session expired. Sign in again to continue.',
  forbidden: 'Request could not be verified. Reload the page and try again.',
};

function errorText(code: string | undefined): string {
  return SECURITY_ERRORS[code ?? 'unavailable'] ?? SECURITY_ERRORS.unavailable!;
}

function setStatus(el: Element | null, kind: 'ok' | 'error', text: string): void {
  if (!(el instanceof HTMLElement)) return;
  el.dataset.kind = kind;
  el.textContent = text;
  el.hidden = false;
}

function clearStatus(el: Element | null): void {
  if (!(el instanceof HTMLElement)) return;
  el.hidden = true;
  el.textContent = '';
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Not yet';
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? iso : parsed.toLocaleString();
}

export function initSecurityTab(root: HTMLElement): { hydrate: () => Promise<void> } {
  const passkeyBadge = root.querySelector('[data-security-passkey-badge]');
  const totpBadge = root.querySelector('[data-security-totp-badge]');
  const recoveryBadge = root.querySelector('[data-security-recovery-badge]');
  const pqTokenBadge = root.querySelector('[data-security-pq-token-badge]');

  const passkeyStatus = root.querySelector('[data-passkey-status]');
  const passkeyUnsupported = root.querySelector('[data-passkey-unsupported]');
  const passkeyForm = root.querySelector('[data-form="passkey-register"]');
  const passkeyNickname = root.querySelector('#passkey-nickname');
  const passkeyAddBtn = root.querySelector('[data-passkey-add]');
  const passkeysList = root.querySelector('[data-passkeys-list]');

  const deleteDialog = root.querySelector('[data-delete-passkey-dialog]');
  const deleteNameEl = root.querySelector('[data-delete-passkey-name]');
  const deleteStatus = root.querySelector('[data-delete-passkey-status]');
  const deleteConfirmBtn = root.querySelector('[data-delete-passkey-confirm]');

  const totpStatus = root.querySelector('[data-totp-status]');
  const totpUnconfigured = root.querySelector('[data-totp-unconfigured]');
  const totpIdle = root.querySelector('[data-totp-idle]');
  const totpStartBtn = root.querySelector('[data-totp-start]');
  const totpPendingBox = root.querySelector('[data-totp-pending-resume]');
  const totpRestartBtn = root.querySelector('[data-totp-restart]');
  const totpCancelPendingBtn = root.querySelector('[data-totp-cancel-pending]');
  const totpEnrollBox = root.querySelector('[data-totp-enroll-box]');
  const totpQrBox = root.querySelector('[data-totp-qr]');
  const totpSecretEl = root.querySelector('[data-totp-secret]');
  const totpCopySecretBtn = root.querySelector('[data-totp-copy-secret]');
  const totpConfirmForm = root.querySelector('[data-form="totp-confirm"]');
  const totpConfirmInput = root.querySelector('#totp-confirm-code');
  const totpCancelBtn = root.querySelector('[data-totp-cancel]');
  const totpEnabledBox = root.querySelector('[data-totp-enabled-box]');
  const totpMetaEl = root.querySelector('[data-totp-meta]');
  const totpDisableOpenBtn = root.querySelector('[data-totp-disable-open]');

  const disableTotpDialog = root.querySelector('[data-disable-totp-dialog]');
  const disableTotpForm = root.querySelector('[data-form="totp-disable"]');
  const disableTotpWrap = root.querySelector('[data-disable-totp-wrap]');
  const disableRecoveryWrap = root.querySelector('[data-disable-recovery-wrap]');
  const disableTotpInput = root.querySelector('#disable-totp-code');
  const disableRecoveryInput = root.querySelector('#disable-recovery-code');
  const disableTotpStatus = root.querySelector('[data-disable-totp-status]');
  const disableTotpCancel = root.querySelector('[data-disable-totp-cancel]');

  const recoveryStatus = root.querySelector('[data-recovery-status]');
  const recoveryRequiresTotp = root.querySelector('[data-recovery-requires-totp]');
  const recoveryControls = root.querySelector('[data-recovery-controls]');
  const recoveryCountEl = root.querySelector('[data-recovery-count]');
  const recoveryRegenOpenBtn = root.querySelector('[data-recovery-regen-open]');
  const recoveryCodesBox = root.querySelector('[data-recovery-codes-box]');
  const recoveryCodesList = root.querySelector('[data-recovery-codes-list]');
  const recoveryCopyBtn = root.querySelector('[data-recovery-copy]');
  const recoveryDownloadBtn = root.querySelector('[data-recovery-download]');
  const recoveryDismissBtn = root.querySelector('[data-recovery-dismiss]');

  const regenDialog = root.querySelector('[data-regen-recovery-dialog]');
  const regenForm = root.querySelector('[data-form="recovery-regen"]');
  const regenCodeInput = root.querySelector('#regen-totp-code');
  const regenStatus = root.querySelector('[data-regen-recovery-status]');
  const regenCancel = root.querySelector('[data-regen-recovery-cancel]');

  let serverRpId: string | null = null;
  let serverUserId: string | null = null;
  let passkeys: SafePasskeyEntry[] = [];
  let passkeyToDelete: SafePasskeyEntry | null = null;
  let totpState: TotpStatusPayload = {};
  let activeSecret = '';
  let visibleRecoveryCodes: string[] = [];
  let webAuthnReady = isWebAuthnSupported();

  const clearEnrollBox = () => {
    activeSecret = '';
    if (totpQrBox) totpQrBox.replaceChildren();
    if (totpSecretEl) totpSecretEl.textContent = '';
    if (totpConfirmForm instanceof HTMLFormElement) totpConfirmForm.reset();
    if (totpEnrollBox instanceof HTMLElement) totpEnrollBox.hidden = true;
  };

  const hideRecoveryCodes = () => {
    visibleRecoveryCodes = [];
    if (recoveryCodesList) recoveryCodesList.replaceChildren();
    if (recoveryCodesBox instanceof HTMLElement) recoveryCodesBox.hidden = true;
  };

  const showRecoveryCodes = (codes: string[]) => {
    visibleRecoveryCodes = [...codes];
    if (!recoveryCodesList || !(recoveryCodesBox instanceof HTMLElement)) return;
    const frag = document.createDocumentFragment();
    for (const code of codes) {
      const li = document.createElement('li');
      const codeEl = document.createElement('code');
      codeEl.textContent = code;
      li.appendChild(codeEl);
      frag.appendChild(li);
    }
    recoveryCodesList.replaceChildren(frag);
    recoveryCodesBox.hidden = false;
  };

  const updateBadges = () => {
    if (passkeyBadge) {
      passkeyBadge.textContent =
        passkeys.length === 0 ? 'No passkeys' : passkeys.length === 1 ? '1 passkey' : `${passkeys.length} passkeys`;
    }
    if (totpBadge) {
      totpBadge.textContent = totpState.enabled
        ? 'Authenticator on'
        : totpState.pending
          ? 'Authenticator pending'
          : 'Authenticator off';
    }
    if (recoveryBadge) {
      const rem = totpState.recovery_codes_remaining ?? 0;
      recoveryBadge.textContent = totpState.enabled ? `${rem} recovery codes left` : 'Recovery codes off';
    }
    if (pqTokenBadge) {
      pqTokenBadge.textContent = totpState.pq_token_signing ? 'ML-DSA-65 tokens on' : 'Classical token fallback';
    }
  };

  const applyTotpUi = () => {
    const configured = totpState.configured !== false;
    const enabled = Boolean(totpState.enabled);
    const pending = Boolean(totpState.pending);
    const enrollingNow =
      totpEnrollBox instanceof HTMLElement && !totpEnrollBox.hidden && activeSecret.length > 0;

    if (totpUnconfigured instanceof HTMLElement) totpUnconfigured.hidden = configured;
    if (totpIdle instanceof HTMLElement) totpIdle.hidden = !configured || enabled || pending || enrollingNow;
    if (totpPendingBox instanceof HTMLElement) totpPendingBox.hidden = !configured || enabled || !pending || enrollingNow;
    if (totpEnabledBox instanceof HTMLElement) totpEnabledBox.hidden = !enabled;
    if (enabled && enrollingNow) clearEnrollBox();

    if (enabled && totpMetaEl) {
      totpMetaEl.textContent = `Enabled ${formatDate(totpState.verified_at)} | ${totpState.algorithm ?? 'SHA-1'} | ${totpState.digits ?? 6} digits | ML-KEM-768 encrypted`;
    }

    const rem = totpState.recovery_codes_remaining ?? 0;
    const total = totpState.recovery_codes_total ?? rem;
    if (recoveryRequiresTotp instanceof HTMLElement) recoveryRequiresTotp.hidden = enabled;
    if (recoveryControls instanceof HTMLElement) recoveryControls.hidden = !enabled;
    if (recoveryCountEl) {
      recoveryCountEl.textContent = `${rem} of ${total} single-use recovery code${total === 1 ? '' : 's'} remaining.`;
    }
    updateBadges();
  };

  const renderPasskeys = () => {
    if (!passkeysList) return;
    passkeysList.replaceChildren();
    if (passkeys.length === 0) {
      const p = document.createElement('p');
      p.className = 'meta';
      p.textContent = 'No passkeys saved yet.';
      passkeysList.appendChild(p);
      return;
    }

    const ul = document.createElement('ul');
    ul.className = 'acct-list';
    for (const pk of passkeys) {
      const li = document.createElement('li');
      li.className = 'acct-session-row';

      const info = document.createElement('div');
      info.className = 'acct-session-info';

      const titleRow = document.createElement('div');
      titleRow.className = 'acct-badges';
      const title = document.createElement('strong');
      title.textContent = pk.nickname || 'Saved passkey';
      titleRow.appendChild(title);

      const algBadge = document.createElement('span');
      algBadge.className = 'badge';
      algBadge.textContent = labelCoseAlg(pk.cose_alg);
      titleRow.appendChild(algBadge);

      if (pk.post_quantum) {
        const pqBadge = document.createElement('span');
        pqBadge.className = 'badge badge--ok';
        pqBadge.textContent = 'Post-quantum';
        titleRow.appendChild(pqBadge);
      }

      const meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = pk.last_used_at
        ? `Added ${formatDate(pk.created_at)} | Last used ${formatDate(pk.last_used_at)}`
        : `Added ${formatDate(pk.created_at)}`;
      info.append(titleRow, meta);

      const actions = document.createElement('div');
      actions.className = 'btn-row';

      const renameForm = document.createElement('form');
      renameForm.className = 'acct-inline-rename';
      renameForm.hidden = true;
      const renameInput = document.createElement('input');
      renameInput.type = 'text';
      renameInput.maxLength = 64;
      renameInput.value = pk.nickname ?? '';
      renameInput.setAttribute('aria-label', `New label for ${pk.nickname || 'saved passkey'}`);
      const saveBtn = document.createElement('button');
      saveBtn.type = 'submit';
      saveBtn.className = 'btn btn--primary';
      saveBtn.textContent = 'Save';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn--stone';
      cancelBtn.textContent = 'Cancel';
      renameForm.append(renameInput, saveBtn, cancelBtn);

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'btn btn--stone';
      renameBtn.textContent = 'Rename';
      renameBtn.addEventListener('click', () => {
        renameForm.hidden = !renameForm.hidden;
        if (!renameForm.hidden) renameInput.focus();
      });
      cancelBtn.addEventListener('click', () => {
        renameForm.hidden = true;
        renameBtn.focus();
      });
      renameForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const res = await fetch('/api/auth/passkey/rename', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ credential_id: pk.credential_id, nickname: renameInput.value.trim() }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setStatus(passkeyStatus, 'error', errorText(err.error));
          return;
        }
        setStatus(passkeyStatus, 'ok', 'Passkey label updated.');
        await loadPasskeys(false);
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn--danger';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        passkeyToDelete = pk;
        if (deleteNameEl) deleteNameEl.textContent = pk.nickname || 'this passkey';
        clearStatus(deleteStatus);
        if (deleteDialog instanceof HTMLDialogElement) deleteDialog.showModal();
      });

      actions.append(renameBtn, removeBtn);
      li.append(info, actions, renameForm);
      ul.appendChild(li);
    }
    passkeysList.appendChild(ul);
  };

  const loadPasskeys = async (syncSignal: boolean) => {
    const res = await fetch('/api/auth/passkey/list');
    if (!res.ok) return;
    const data = (await res.json()) as {
      passkeys?: SafePasskeyEntry[];
      rp_id?: string | null;
      user_id?: string | null;
    };
    passkeys = Array.isArray(data.passkeys) ? data.passkeys : [];
    serverRpId = typeof data.rp_id === 'string' ? data.rp_id : null;
    serverUserId = typeof data.user_id === 'string' ? data.user_id : null;
    renderPasskeys();
    updateBadges();
    if (syncSignal) {
      await signalAllAcceptedCredentialsSafe(
        serverRpId,
        serverUserId,
        passkeys.map((p) => p.credential_id),
      );
    }
  };

  const loadTotp = async () => {
    const res = await fetch('/api/auth/totp/status');
    if (!res.ok) return;
    totpState = (await res.json()) as TotpStatusPayload;
    applyTotpUi();
  };

  const hydrate = async () => {
    const caps = await getPasskeyCapabilities();
    webAuthnReady = caps.supported;
    if (passkeyUnsupported instanceof HTMLElement) passkeyUnsupported.hidden = caps.supported;
    if (passkeyForm instanceof HTMLFormElement) passkeyForm.hidden = !caps.supported;
    if (passkeyAddBtn instanceof HTMLButtonElement) passkeyAddBtn.disabled = !caps.supported;
    await Promise.all([loadPasskeys(true), loadTotp()]);
  };

  if (passkeyForm instanceof HTMLFormElement) {
    passkeyForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!webAuthnReady) return;
      clearStatus(passkeyStatus);
      if (passkeyAddBtn instanceof HTMLButtonElement) passkeyAddBtn.disabled = true;
      try {
        const optRes = await fetch('/api/auth/passkey/register/options', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({}),
        });
        const optData = (await optRes.json().catch(() => ({}))) as {
          options?: Record<string, unknown>;
          error?: string;
        };
        if (!optRes.ok || !optData.options) {
          setStatus(passkeyStatus, 'error', errorText(optData.error));
          return;
        }
        const challenge = typeof optData.options.challenge === 'string' ? optData.options.challenge : '';
        const rpObj = optData.options.rp as { id?: string } | undefined;
        const optRpId = typeof rpObj?.id === 'string' ? rpObj.id : serverRpId;
        const publicKey = parseCreationOptions(optData.options);

        let cred: Credential | null = null;
        try {
          cred = await navigator.credentials.create({ publicKey });
        } catch (err) {
          const name = err instanceof Error ? err.name : '';
          setStatus(
            passkeyStatus,
            name === 'NotAllowedError' || name === 'AbortError' ? 'ok' : 'error',
            name === 'NotAllowedError' || name === 'AbortError'
              ? 'Passkey setup was canceled.'
              : 'Could not create a passkey on this device.',
          );
          return;
        }
        if (!cred || typeof (cred as PublicKeyCredential).response === 'undefined') {
          setStatus(passkeyStatus, 'error', 'No passkey response was returned.');
          return;
        }

        const encoded = serializeRegistrationCredential(cred as PublicKeyCredential);
        const nickname =
          passkeyNickname instanceof HTMLInputElement ? passkeyNickname.value.trim() : '';
        const verifyRes = await fetch('/api/auth/passkey/register/verify', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            challenge,
            response: encoded,
            ...(nickname ? { nickname } : {}),
          }),
        });
        const verifyData = (await verifyRes.json().catch(() => ({}))) as {
          ok?: boolean;
          cose_alg?: number;
          post_quantum?: boolean;
          error?: string;
        };
        if (!verifyRes.ok) {
          if (verifyRes.status === 400) {
            await signalUnknownCredentialSafe(optRpId, encoded.id);
          }
          setStatus(passkeyStatus, 'error', errorText(verifyData.error));
          return;
        }
        if (passkeyNickname instanceof HTMLInputElement) passkeyNickname.value = '';
        const algText = typeof verifyData.cose_alg === 'number' ? labelCoseAlg(verifyData.cose_alg) : 'passkey';
        setStatus(
          passkeyStatus,
          'ok',
          verifyData.post_quantum
            ? `Post-quantum passkey added (${algText}).`
            : `Passkey added (${algText}).`,
        );
        await loadPasskeys(true);
      } finally {
        if (passkeyAddBtn instanceof HTMLButtonElement) passkeyAddBtn.disabled = !webAuthnReady;
      }
    });
  }

  if (deleteConfirmBtn instanceof HTMLButtonElement) {
    deleteConfirmBtn.addEventListener('click', async () => {
      if (!passkeyToDelete) return;
      clearStatus(deleteStatus);
      const res = await fetch('/api/auth/passkey/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ credential_id: passkeyToDelete.credential_id }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStatus(deleteStatus, 'error', errorText(err.error));
        return;
      }
      passkeyToDelete = null;
      if (deleteDialog instanceof HTMLDialogElement) deleteDialog.close();
      setStatus(passkeyStatus, 'ok', 'Passkey removed.');
      await loadPasskeys(true);
    });
  }

  const startTotpEnroll = async () => {
    clearStatus(totpStatus);
    hideRecoveryCodes();
    const res = await fetch('/api/auth/totp/enroll', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = (await res.json().catch(() => ({}))) as {
      secret?: string;
      otpauth_uri?: string;
      error?: string;
    };
    if (!res.ok || !data.secret || !data.otpauth_uri) {
      setStatus(totpStatus, 'error', errorText(data.error));
      return;
    }
    activeSecret = data.secret;
    if (totpSecretEl) totpSecretEl.textContent = data.secret;
    if (totpQrBox) {
      try {
        totpQrBox.replaceChildren(
          renderQrSvgElement(data.otpauth_uri, 'Scan with your authenticator app'),
        );
      } catch {
        const note = document.createElement('p');
        note.className = 'meta';
        note.textContent = 'QR code unavailable. Enter the setup key manually.';
        totpQrBox.replaceChildren(note);
      }
    }
    if (totpIdle instanceof HTMLElement) totpIdle.hidden = true;
    if (totpPendingBox instanceof HTMLElement) totpPendingBox.hidden = true;
    if (totpEnrollBox instanceof HTMLElement) totpEnrollBox.hidden = false;
    if (totpConfirmInput instanceof HTMLInputElement) totpConfirmInput.focus();
  };

  if (totpStartBtn instanceof HTMLButtonElement) totpStartBtn.addEventListener('click', () => void startTotpEnroll());
  if (totpRestartBtn instanceof HTMLButtonElement) totpRestartBtn.addEventListener('click', () => void startTotpEnroll());

  if (totpCopySecretBtn instanceof HTMLButtonElement) {
    totpCopySecretBtn.addEventListener('click', async () => {
      if (!activeSecret) return;
      try {
        await navigator.clipboard.writeText(activeSecret);
        setStatus(totpStatus, 'ok', 'Setup key copied.');
      } catch {
        setStatus(totpStatus, 'error', 'Copy failed. Select and copy the key manually.');
      }
    });
  }

  const cancelPending = async () => {
    clearStatus(totpStatus);
    const res = await fetch('/api/auth/totp/disable', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      if (err.error !== 'not_found') {
        setStatus(totpStatus, 'error', errorText(err.error));
        return;
      }
    }
    clearEnrollBox();
    setStatus(totpStatus, 'ok', 'Pending setup canceled.');
    await loadTotp();
  };
  if (totpCancelBtn instanceof HTMLButtonElement) totpCancelBtn.addEventListener('click', () => void cancelPending());
  if (totpCancelPendingBtn instanceof HTMLButtonElement) totpCancelPendingBtn.addEventListener('click', () => void cancelPending());

  if (totpConfirmForm instanceof HTMLFormElement) {
    totpConfirmForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearStatus(totpStatus);
      const code = totpConfirmInput instanceof HTMLInputElement ? totpConfirmInput.value.trim() : '';
      const res = await fetch('/api/auth/totp/confirm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        recovery_codes?: string[];
        error?: string;
      };
      if (!res.ok) {
        setStatus(totpStatus, 'error', errorText(data.error));
        return;
      }
      clearEnrollBox();
      setStatus(totpStatus, 'ok', 'Authenticator app enabled.');
      if (Array.isArray(data.recovery_codes) && data.recovery_codes.length > 0) {
        showRecoveryCodes(data.recovery_codes);
        setStatus(recoveryStatus, 'ok', 'Save these single-use recovery codes somewhere safe.');
      }
      await loadTotp();
    });
  }

  const syncDisableMethod = () => {
    const selected = root.querySelector('input[name="disable_method"]:checked');
    const useRecovery = selected instanceof HTMLInputElement && selected.value === 'recovery';
    if (disableTotpWrap instanceof HTMLElement) disableTotpWrap.hidden = useRecovery;
    if (disableRecoveryWrap instanceof HTMLElement) disableRecoveryWrap.hidden = !useRecovery;
    if (disableTotpInput instanceof HTMLInputElement) {
      disableTotpInput.disabled = useRecovery;
      disableTotpInput.required = !useRecovery;
    }
    if (disableRecoveryInput instanceof HTMLInputElement) {
      disableRecoveryInput.disabled = !useRecovery;
      disableRecoveryInput.required = useRecovery;
    }
  };
  for (const radio of root.querySelectorAll('input[name="disable_method"]')) {
    radio.addEventListener('change', syncDisableMethod);
  }
  if (totpDisableOpenBtn instanceof HTMLButtonElement && disableTotpDialog instanceof HTMLDialogElement) {
    totpDisableOpenBtn.addEventListener('click', () => {
      if (disableTotpForm instanceof HTMLFormElement) disableTotpForm.reset();
      syncDisableMethod();
      clearStatus(disableTotpStatus);
      disableTotpDialog.showModal();
    });
  }
  if (disableTotpCancel instanceof HTMLButtonElement && disableTotpDialog instanceof HTMLDialogElement) {
    disableTotpCancel.addEventListener('click', () => disableTotpDialog.close());
  }
  if (disableTotpForm instanceof HTMLFormElement) {
    disableTotpForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearStatus(disableTotpStatus);
      const selected = root.querySelector('input[name="disable_method"]:checked');
      const useRecovery = selected instanceof HTMLInputElement && selected.value === 'recovery';
      const body = useRecovery
        ? { recovery_code: disableRecoveryInput instanceof HTMLInputElement ? disableRecoveryInput.value.trim() : '' }
        : { code: disableTotpInput instanceof HTMLInputElement ? disableTotpInput.value.trim() : '' };
      const res = await fetch('/api/auth/totp/disable', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStatus(disableTotpStatus, 'error', errorText(err.error));
        return;
      }
      if (disableTotpDialog instanceof HTMLDialogElement) disableTotpDialog.close();
      hideRecoveryCodes();
      setStatus(totpStatus, 'ok', 'Authenticator app disabled.');
      await loadTotp();
    });
  }

  if (recoveryRegenOpenBtn instanceof HTMLButtonElement && regenDialog instanceof HTMLDialogElement) {
    recoveryRegenOpenBtn.addEventListener('click', () => {
      if (regenForm instanceof HTMLFormElement) regenForm.reset();
      clearStatus(regenStatus);
      regenDialog.showModal();
    });
  }
  if (regenCancel instanceof HTMLButtonElement && regenDialog instanceof HTMLDialogElement) {
    regenCancel.addEventListener('click', () => regenDialog.close());
  }
  if (regenForm instanceof HTMLFormElement) {
    regenForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearStatus(regenStatus);
      const code = regenCodeInput instanceof HTMLInputElement ? regenCodeInput.value.trim() : '';
      const res = await fetch('/api/auth/totp/recovery-codes/rotate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        recovery_codes?: string[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(data.recovery_codes)) {
        setStatus(regenStatus, 'error', errorText(data.error));
        return;
      }
      if (regenDialog instanceof HTMLDialogElement) regenDialog.close();
      showRecoveryCodes(data.recovery_codes);
      setStatus(recoveryStatus, 'ok', 'Recovery codes rotated. Previous codes no longer work.');
      await loadTotp();
    });
  }

  if (recoveryCopyBtn instanceof HTMLButtonElement) {
    recoveryCopyBtn.addEventListener('click', async () => {
      if (visibleRecoveryCodes.length === 0) return;
      try {
        await navigator.clipboard.writeText(visibleRecoveryCodes.join('\n'));
        setStatus(recoveryStatus, 'ok', 'Recovery codes copied.');
      } catch {
        setStatus(recoveryStatus, 'error', 'Copy failed. Download or copy the codes manually.');
      }
    });
  }
  if (recoveryDownloadBtn instanceof HTMLButtonElement) {
    recoveryDownloadBtn.addEventListener('click', () => {
      if (visibleRecoveryCodes.length === 0) return;
      const blob = new Blob([`${visibleRecoveryCodes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'recovery-codes.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }
  if (recoveryDismissBtn instanceof HTMLButtonElement) {
    recoveryDismissBtn.addEventListener('click', () => {
      hideRecoveryCodes();
      clearStatus(recoveryStatus);
    });
  }

  return { hydrate };
}
