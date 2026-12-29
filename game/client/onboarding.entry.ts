/**
 * Lazy-loaded browser module for consent-safe provider onboarding and honest AI client disclosures.
 * Reuses packages/core/onboarding.ts (which wraps @colorado-startups/character-kit/app and registry)
 * with zero node:* imports, zero password inputs, and strict CSP-safe DOM creation.
 */
import {
  ONBOARDING_BOUNDARIES,
  PLUGIN_PREFIX,
  PROVIDER_ONBOARDING,
  beginProviderAuth,
  cancelProviderAuth,
  classifyProviderAuthError,
  completeProviderAuth,
  createOnboardingState,
  createProviderOnboardingIpc,
  denyProviderAuth,
  expireProviderAuth,
  failProviderAuth,
  getClientDisclosure,
  revokeProviderAuth,
  selectAccountPath,
  type AccountPath,
  type OnboardingState,
  type ProviderAuthStatus,
  type ProviderId,
} from '../../packages/core/onboarding.ts';

import {
  DEFAULT_BOOTSTRAP_MCP_ENDPOINT,
  IDENTITY_CAVEAT,
  cancelPairingSession,
  createPairingSession,
  verifyPairingHandshakeReceipt,
  type BootstrapHandshakeReceipt,
  type PairingSession,
} from '../../packages/mcp-worker/pairing.ts';

export {
  ONBOARDING_BOUNDARIES,
  PLUGIN_PREFIX,
  PROVIDER_ONBOARDING,
  beginProviderAuth,
  cancelProviderAuth,
  classifyProviderAuthError,
  completeProviderAuth,
  createOnboardingState,
  createProviderOnboardingIpc,
  denyProviderAuth,
  expireProviderAuth,
  failProviderAuth,
  getClientDisclosure,
  revokeProviderAuth,
  selectAccountPath,
};

export interface OnboardingDesktopHandlers {
  connectGithub?: () => Promise<void> | void;
  cancelGithub?: () => Promise<void> | void;
  disconnectGithub?: () => Promise<void> | void;
  connectCloudflare?: () => Promise<void> | void;
  cancelCloudflare?: () => Promise<void> | void;
  disconnectCloudflare?: () => Promise<void> | void;
}

export interface OnboardingUiController {
  updateClient(clientId: string): void;
  getState(): OnboardingState;
  setState(next: OnboardingState): void;
  applyTransition(updater: (current: OnboardingState) => OnboardingState): OnboardingState;
  bindDesktopHandlers(handlers: OnboardingDesktopHandlers): void;
}

const STATUS_LABELS: Readonly<Record<ProviderAuthStatus, string>> = Object.freeze({
  idle: 'Existing account',
  'signup-guided': 'New account',
  pending: 'Waiting for consent',
  authorized: 'Authorized',
  cancelled: 'Cancelled',
  denied: 'Access denied',
  expired: 'Expired',
  revoked: 'Disconnected',
  error: 'Error',
});

const PROVIDERS: readonly ProviderId[] = ['github', 'cloudflare'];

function el<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function makePill(text: string, extraClass = ''): HTMLSpanElement {
  const pill = document.createElement('span');
  pill.className = `pill${extraClass ? ` ${extraClass}` : ''}`;
  pill.textContent = text;
  return pill;
}

function renderClientDisclosure(
  clientId: string,
  observedReceipt: BootstrapHandshakeReceipt | null = null,
): void {
  const box = el<HTMLElement>('clientDisclosure');
  if (!box) return;
  const info = getClientDisclosure(clientId);
  const matchedReceipt = observedReceipt && observedReceipt.client.id === info.clientId ? observedReceipt : null;

  const pills = document.createElement('div');
  pills.className = 'disclosure-pills';
  pills.append(
    matchedReceipt
      ? makePill('Bootstrap handshake observed (self-reported)', 'status-authorized')
      : makePill('Untested export', 'status-pending'),
    makePill(
      info.subscriptionRequirement === 'separate-paid-or-account'
        ? 'Separate account / subscription'
        : 'Own model provider or local',
      'status-idle',
    ),
    makePill('Direct /mcp required', 'status-idle'),
  );

  const verifyP = document.createElement('p');
  verifyP.className = 'muted';
  verifyP.textContent = matchedReceipt
    ? `Observed ${matchedReceipt.client.id}@${matchedReceipt.client.reportedVersion} (${matchedReceipt.client.reportedOs}) at ${matchedReceipt.endpoint}. Other clients remain untested exports. ${IDENTITY_CAVEAT}`
    : info.verificationLabel;

  const subP = document.createElement('p');
  subP.className = 'muted';
  subP.textContent = info.subscriptionLabel;

  const nodes: HTMLElement[] = [pills, verifyP, subP];
  if (info.directoryPolicyNote) {
    const policyP = document.createElement('p');
    policyP.className = 'disclosure-policy';
    policyP.textContent = info.directoryPolicyNote;
    nodes.push(policyP);
  }
  box.replaceChildren(...nodes);
}

let activeController: OnboardingUiController | null = null;

export function mountOnboardingUi(opts: { initialClient?: string } = {}): OnboardingUiController {
  if (activeController) {
    if (opts.initialClient) activeController.updateClient(opts.initialClient);
    return activeController;
  }
  let state = createOnboardingState();
  let desktopHandlers: OnboardingDesktopHandlers | null = null;
  let clientId = opts.initialClient ?? 'claude';
  let pairingSession: PairingSession | null = null;
  let pairingNote =
    'Start a session, run verify_bootstrap_handshake from your desktop AI client, and paste the JSON receipt here.';
  let pairingRejected = false;
  let pairingReceiptDraft = '';
  let lastObservedReceipt: BootstrapHandshakeReceipt | null = null;

  const hasDesktopHandler = (provider: ProviderId): boolean =>
    Boolean(provider === 'github' ? desktopHandlers?.connectGithub : desktopHandlers?.connectCloudflare);

  const renderPairing = (): void => {
    const host = el<HTMLElement>('bootstrapPairing');
    if (!host) return;

    const head = document.createElement('div');
    head.className = 'panel-head';
    const title = document.createElement('h3');
    title.id = 'pairingHeading';
    title.textContent = 'Bootstrap HTTPS /mcp Pairing';

    let badgeText = 'Not paired';
    let badgeClass = 'status-idle';
    if (pairingRejected) {
      badgeText = 'Rejected';
      badgeClass = 'status-denied';
    } else if (pairingSession?.status === 'pending') {
      badgeText = 'Pending handshake';
      badgeClass = 'status-pending';
    } else if (pairingSession?.status === 'cancelled') {
      badgeText = 'Cancelled';
      badgeClass = 'status-cancelled';
    } else if (pairingSession?.status === 'expired') {
      badgeText = 'Expired';
      badgeClass = 'status-expired';
    } else if (pairingSession?.status === 'verified') {
      badgeText = 'Handshake observed (self-reported)';
      badgeClass = 'status-authorized';
    }
    const badge = makePill(badgeText, badgeClass);
    badge.dataset.pairingStatus = pairingRejected ? 'rejected' : (pairingSession?.status ?? 'idle');
    head.append(title, badge);

    const caveatP = document.createElement('p');
    caveatP.className = 'muted';
    caveatP.textContent =
      `${IDENTITY_CAVEAT} Curl, ZIP export, provider login, and URL attachment alone earn zero pairing proof.`;

    const actions = document.createElement('div');
    actions.className = 'controls';

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'btn btn-xs active';
    startBtn.dataset.pairingStart = 'true';
    startBtn.textContent = 'Start Bootstrap Pairing Session';
    startBtn.onclick = () => {
      pairingSession = createPairingSession({
        expectedEndpoint: DEFAULT_BOOTSTRAP_MCP_ENDPOINT,
        expectedClientId: clientId,
      });
      pairingRejected = false;
      pairingReceiptDraft = '';
      pairingNote = `Waiting for ${pairingSession.expectedClientId ?? 'desktop client'} tool call before ${pairingSession.expiresAtIso}.`;
      renderPairing();
    };

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-xs';
    cancelBtn.dataset.pairingCancel = 'true';
    cancelBtn.textContent = 'Cancel Session';
    cancelBtn.disabled = pairingSession?.status !== 'pending';
    cancelBtn.onclick = () => {
      if (!pairingSession) return;
      pairingSession = cancelPairingSession(pairingSession);
      pairingRejected = false;
      pairingNote = 'Pairing session cancelled. This session cannot accept a handshake receipt.';
      renderPairing();
    };

    actions.append(startBtn, cancelBtn);

    const children: HTMLElement[] = [head, caveatP, actions];

    if (pairingSession) {
      const box = document.createElement('div');
      box.className = 'pairing-box';

      const meta = document.createElement('p');
      meta.className = 'mono muted';
      meta.textContent =
        `sessionId=${pairingSession.sessionId} | nonce=${pairingSession.nonce} | endpoint=${pairingSession.expectedEndpoint} | expires=${pairingSession.expiresAtIso}`;

      const prompt = document.createElement('pre');
      prompt.className = 'mono pairing-prompt';
      prompt.textContent = pairingSession.toolCallPrompt;

      box.append(meta, prompt);
      children.push(box);
    }

    const receiptLabel = document.createElement('label');
    receiptLabel.className = 'pairing-label muted';
    receiptLabel.htmlFor = 'pairingReceiptInput';
    receiptLabel.textContent = 'Paste JSON receipt from verify_bootstrap_handshake:';

    const receiptInput = document.createElement('textarea');
    receiptInput.id = 'pairingReceiptInput';
    receiptInput.className = 'mono pairing-textarea';
    receiptInput.rows = 3;
    receiptInput.placeholder = '{"schemaVersion":1,"kind":"bootstrap-handshake-receipt",...}';
    receiptInput.value = pairingReceiptDraft;
    receiptInput.oninput = () => {
      pairingReceiptDraft = receiptInput.value;
    };

    const verifyRow = document.createElement('div');
    verifyRow.className = 'controls';
    const verifyBtn = document.createElement('button');
    verifyBtn.type = 'button';
    verifyBtn.className = 'btn btn-xs';
    verifyBtn.dataset.pairingVerify = 'true';
    verifyBtn.textContent = 'Verify Handshake Receipt';
    verifyBtn.onclick = async () => {
      if (!pairingSession) {
        pairingRejected = true;
        pairingNote = 'Rejected: start a pairing session before verifying a receipt.';
        renderPairing();
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(pairingReceiptDraft);
      } catch {
        pairingRejected = true;
        pairingNote = 'Rejected (invalid_receipt): paste valid JSON returned by verify_bootstrap_handshake.';
        renderPairing();
        return;
      }
      const sessionAtStart = pairingSession;
      const result = await verifyPairingHandshakeReceipt(sessionAtStart, parsed);
      if (pairingSession !== sessionAtStart) return;
      pairingSession = result.session;
      if (result.accepted) {
        pairingRejected = false;
        lastObservedReceipt = result.receipt;
        pairingNote =
          `Verified (${result.receipt.identityAssurance}): ${result.receipt.client.id}@${result.receipt.client.reportedVersion} (${result.receipt.client.reportedOs}) on ${result.receipt.endpoint} | initialize=${result.receipt.initializeObserved} | digest=${result.receipt.receiptDigest.slice(0, 16)}...`;
        renderClientDisclosure(clientId, lastObservedReceipt);
      } else {
        pairingRejected = true;
        pairingNote = `Rejected (${result.reason}): ${result.detail}`;
      }
      renderPairing();
    };
    verifyRow.appendChild(verifyBtn);

    const statusLine = document.createElement('p');
    statusLine.className = 'mono muted provider-status-line';
    statusLine.dataset.pairingNote = 'true';
    statusLine.setAttribute('aria-live', 'polite');
    statusLine.textContent = pairingNote;

    children.push(receiptLabel, receiptInput, verifyRow, statusLine);
    host.replaceChildren(...children);
  };

  const renderProviders = (): void => {
    const host = el<HTMLElement>('providerOnboarding');
    if (!host) return;

    const head = document.createElement('div');
    head.className = 'panel-head';
    const title = document.createElement('h3');
    title.id = 'onboardingHeading';
    title.textContent = 'Consent-Safe Provider Onboarding';
    head.append(title, makePill('Provider-Owned Auth · $0 Free Defaults · No Runtime Node'));

    const grid = document.createElement('div');
    grid.className = 'provider-grid';

    for (const provider of PROVIDERS) {
      const guide = PROVIDER_ONBOARDING[provider];
      const entry = state[provider];
      const isDesktop = hasDesktopHandler(provider);

      const card = document.createElement('article');
      card.className = 'provider-card';
      card.dataset.providerCard = provider;

      const cardHead = document.createElement('div');
      cardHead.className = 'panel-head';
      const label = document.createElement('h4');
      label.textContent = guide.label;
      const badge = makePill(STATUS_LABELS[entry.status], `status-${entry.status}`);
      badge.dataset.providerStatus = provider;
      cardHead.append(label, badge);

      const methodP = document.createElement('p');
      methodP.className = 'muted';
      methodP.textContent = guide.authMethod;

      const pathGroup = document.createElement('div');
      pathGroup.className = 'controls';
      pathGroup.setAttribute('role', 'group');
      pathGroup.setAttribute('aria-label', `${guide.label} account type`);

      const makePathBtn = (path: AccountPath, text: string) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `btn btn-xs${entry.accountPath === path ? ' active' : ''}`;
        b.dataset.providerPath = `${provider}:${path}`;
        b.setAttribute('aria-pressed', String(entry.accountPath === path));
        b.textContent = text;
        b.onclick = () => {
          state = selectAccountPath(state, provider, path);
          renderProviders();
        };
        return b;
      };
      pathGroup.append(
        makePathBtn('existing', 'Existing account'),
        makePathBtn('new', 'New account'),
      );

      const steps = document.createElement('ol');
      steps.className = 'provider-steps muted';
      const stepLines = entry.accountPath === 'new' ? guide.newAccountSteps : guide.existingAccountSteps;
      for (const line of stepLines) {
        const li = document.createElement('li');
        li.textContent = line;
        steps.appendChild(li);
      }

      const linkRow = document.createElement('div');
      linkRow.className = 'provider-links';
      const link = document.createElement('a');
      link.className = 'provider-link';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const isPending = entry.status === 'pending';
      link.href = isPending
        ? (entry.verificationUri ?? guide.authorizeUrl)
        : entry.accountPath === 'new'
          ? guide.signupUrl
          : (entry.verificationUri ?? guide.authorizeUrl);
      link.textContent = isPending || entry.accountPath !== 'new'
        ? `Open ${guide.label} authorization (${guide.allowedHosts[0]})`
        : `Open ${guide.label} signup (${guide.allowedHosts[0]})`;
      linkRow.appendChild(link);

      const billing = document.createElement('p');
      billing.className = 'muted billing-note';
      billing.textContent = guide.billingSummary;

      const actions = document.createElement('div');
      actions.className = 'controls';

      const startBtn = document.createElement('button');
      startBtn.type = 'button';
      startBtn.className = 'btn btn-xs active';
      startBtn.dataset.providerStart = provider;
      startBtn.textContent = guide.primaryActionLabel;
      startBtn.onclick = () => {
        const handler = provider === 'github' ? desktopHandlers?.connectGithub : desktopHandlers?.connectCloudflare;
        if (handler) {
          void handler();
          return;
        }
        state = beginProviderAuth(state, provider);
        renderProviders();
      };

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn-xs';
      cancelBtn.dataset.providerCancel = provider;
      cancelBtn.textContent = 'Cancel';
      cancelBtn.disabled = entry.status !== 'pending' && entry.status !== 'signup-guided';
      cancelBtn.onclick = () => {
        const handler = provider === 'github' ? desktopHandlers?.cancelGithub : desktopHandlers?.cancelCloudflare;
        if (handler) {
          void handler();
          return;
        }
        state = cancelProviderAuth(state, provider);
        renderProviders();
      };

      actions.append(startBtn, cancelBtn);

      if (entry.status === 'authorized') {
        const disconnectBtn = document.createElement('button');
        disconnectBtn.type = 'button';
        disconnectBtn.className = 'btn btn-xs';
        disconnectBtn.dataset.providerDisconnect = provider;
        disconnectBtn.textContent = 'Disconnect';
        disconnectBtn.onclick = () => {
          const handler = provider === 'github'
            ? desktopHandlers?.disconnectGithub
            : desktopHandlers?.disconnectCloudflare;
          if (handler) {
            void handler();
            return;
          }
          state = revokeProviderAuth(state, provider);
          renderProviders();
        };
        actions.appendChild(disconnectBtn);
      }

      if (!isDesktop && entry.status === 'pending') {
        const denyBtn = document.createElement('button');
        denyBtn.type = 'button';
        denyBtn.className = 'btn btn-xs';
        denyBtn.dataset.providerDeny = provider;
        denyBtn.textContent = 'Provider denied access?';
        denyBtn.onclick = () => {
          state = denyProviderAuth(state, provider);
          renderProviders();
        };
        actions.appendChild(denyBtn);
      }

      const statusLine = document.createElement('p');
      statusLine.className = 'mono muted provider-status-line';
      statusLine.dataset.providerNote = provider;
      statusLine.setAttribute('aria-live', 'polite');
      statusLine.textContent = entry.note;

      card.append(cardHead, methodP, pathGroup, steps, linkRow, billing, actions, statusLine);
      grid.appendChild(card);
    }

    const boundaries = document.createElement('ul');
    boundaries.className = 'boundary-list muted';
    for (const line of Object.values(ONBOARDING_BOUNDARIES)) {
      const li = document.createElement('li');
      li.textContent = line;
      boundaries.appendChild(li);
    }

    host.replaceChildren(head, grid, boundaries);
  };

  renderClientDisclosure(clientId, lastObservedReceipt);
  renderPairing();
  renderProviders();

  const clientSelect = el<HTMLSelectElement>('clientSelect');
  clientSelect?.addEventListener('change', () => {
    clientId = clientSelect.value;
    renderClientDisclosure(clientId, lastObservedReceipt);
  });

  activeController = {
    updateClient(nextClientId: string) {
      clientId = nextClientId;
      renderClientDisclosure(clientId, lastObservedReceipt);
    },
    getState() {
      return state;
    },
    setState(next: OnboardingState) {
      state = createOnboardingState(next);
      renderProviders();
    },
    applyTransition(updater: (current: OnboardingState) => OnboardingState) {
      state = updater(state);
      renderProviders();
      return state;
    },
    bindDesktopHandlers(handlers: OnboardingDesktopHandlers) {
      desktopHandlers = handlers;
      renderProviders();
    },
  };
  return activeController;
}
