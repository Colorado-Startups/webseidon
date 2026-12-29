/**
 * Consent-safe provider onboarding state machine and honest client disclosures.
 * Reuses canonical @colorado-startups/character-kit plumbing with zero node:* imports
 * so the module runs identically in strict Node tests, browsers, and Tauri webviews.
 */
import {
  PLUGIN_PREFIX,
  WIZARD_STEPS,
  createCharacterKitIpc,
  createWizardState,
  evaluateWizardProgress,
  sanitizePlainData,
  type CharacterKitIpc,
  type WizardState,
} from '@colorado-startups/character-kit/app';
import { DESKTOP_CLIENTS, resolveClientId } from './clients.ts';

export { PLUGIN_PREFIX, WIZARD_STEPS };
export type { CharacterKitIpc, WizardState };

export type ProviderId = 'github' | 'cloudflare';
export type AccountPath = 'existing' | 'new';
export type ProviderAuthStatus =
  | 'idle'
  | 'signup-guided'
  | 'pending'
  | 'authorized'
  | 'cancelled'
  | 'denied'
  | 'expired'
  | 'revoked'
  | 'error';

export type ProviderAuthOutcome = 'denied' | 'cancelled' | 'expired' | 'error';

export interface ProviderOnboardingGuide {
  readonly id: ProviderId;
  readonly label: string;
  readonly signupUrl: string;
  readonly authorizeUrl: string;
  readonly allowedHosts: readonly string[];
  readonly authMethod: string;
  readonly primaryActionLabel: string;
  readonly billingSummary: string;
  readonly newAccountSteps: readonly string[];
  readonly existingAccountSteps: readonly string[];
  readonly consentGuarantees: readonly string[];
}

export interface ProviderStateEntry {
  readonly accountPath: AccountPath;
  readonly status: ProviderAuthStatus;
  readonly note: string;
  readonly verificationUri: string | null;
  readonly userCode: string | null;
  readonly summary: string | null;
}

export interface OnboardingState {
  readonly github: ProviderStateEntry;
  readonly cloudflare: ProviderStateEntry;
}

export interface ClientDisclosure {
  readonly clientId: string;
  readonly label: string;
  readonly verificationStatus: 'untested-export';
  readonly verificationLabel: string;
  readonly subscriptionRequirement: 'separate-paid-or-account' | 'own-model-or-local';
  readonly subscriptionLabel: string;
  readonly directMcpRequired: true;
  readonly directoryPolicyNote?: string;
}

export const ONBOARDING_BOUNDARIES = Object.freeze({
  noPasswords: 'Webseidon never asks for, reads, or stores GitHub or Cloudflare passwords.',
  providerOwnedIdentity:
    'Account creation, email verification, 2FA/passkeys, recovery codes, and provider terms stay directly on github.com and dash.cloudflare.com.',
  noAutomaticBilling:
    'Webseidon never adds payment cards, enables paid plans, buys directory listings, or charges for AI subscriptions automatically.',
  noCloudSyncPromise:
    'Harbor state stays local or in your exported .webseidon/harbor.json file; no optional cloud sync is promised or enabled.',
  openAiDirectoryRefusal:
    'Identity/Persona-based OpenAI directory submission is declined by owner policy; direct Streamable HTTP /mcp pairing remains required.',
  noRuntimeNode:
    'Desktop onboarding uses native OS browser and keychain plumbing via Character Kit without requiring runtime Node.js.',
});

export const PROVIDER_ONBOARDING: Readonly<Record<ProviderId, ProviderOnboardingGuide>> = Object.freeze({
  github: Object.freeze({
    id: 'github',
    label: 'GitHub',
    signupUrl: 'https://github.com/signup',
    authorizeUrl: 'https://github.com/login/device',
    allowedHosts: Object.freeze(['github.com']),
    authMethod: 'GitHub App Device Flow (fine-grained, zero client secret)',
    primaryActionLabel: 'Start GitHub Device Flow',
    billingSummary:
      'GitHub Free supports public and private repositories at $0. Optional paid GitHub plans stay in GitHub billing; Webseidon never bills or subscribes automatically.',
    newAccountSteps: Object.freeze([
      'Open github.com/signup in your browser and create your GitHub account directly.',
      'Complete email verification, 2FA or passkey setup, recovery codes, and GitHub terms on GitHub.',
      'Return here and start GitHub Device Flow to authorize only the repositories you choose.',
    ]),
    existingAccountSteps: Object.freeze([
      'Start GitHub Device Flow in Webseidon to generate a one-time public device code.',
      'Open github.com/login/device in your browser and review the fine-grained permissions on GitHub.',
      'Approve or deny on GitHub, or click Cancel here anytime before completing authorization.',
    ]),
    consentGuarantees: Object.freeze([
      'No passwords collected or stored.',
      'No identity, 2FA, recovery, or terms bypass.',
      'No automatic billing or paid plan activation.',
      'Authorized tokens remain in native code and OS keychain only.',
    ]),
  }),
  cloudflare: Object.freeze({
    id: 'cloudflare',
    label: 'Cloudflare',
    signupUrl: 'https://dash.cloudflare.com/sign-up',
    authorizeUrl: 'https://dash.cloudflare.com/oauth2/auth',
    allowedHosts: Object.freeze(['dash.cloudflare.com']),
    authMethod: 'Cloudflare OAuth 2.0 PKCE S256 (loopback 127.0.0.1, zero client secret)',
    primaryActionLabel: 'Connect Cloudflare ($0 PKCE)',
    billingSummary:
      'Cloudflare Workers Free ($0, no credit card required for static assets and scoped /mcp) is managed in Cloudflare. Paid Workers plans, domains, or add-ons are never enabled or billed automatically.',
    newAccountSteps: Object.freeze([
      'Open dash.cloudflare.com/sign-up in your browser and create your Cloudflare account directly.',
      'Complete email verification, 2FA or recovery setup, and Cloudflare terms on Cloudflare.',
      'Return here and connect via OAuth 2.0 PKCE S256 to review access on Cloudflare.',
    ]),
    existingAccountSteps: Object.freeze([
      'Click Connect Cloudflare in Webseidon to launch the provider-owned PKCE sign-in page.',
      'Sign in directly on dash.cloudflare.com and review the workers-scripts.admin permission.',
      'Approve or deny on Cloudflare, or click Cancel here before the sign-in finishes.',
    ]),
    consentGuarantees: Object.freeze([
      'No passwords collected or stored.',
      'No identity, 2FA, recovery, or terms bypass.',
      'No automatic paid bindings, domains, or billing.',
      'Authorized tokens remain in native code and OS keychain only.',
    ]),
  }),
});

export function validateProviderUrl(provider: ProviderId, rawUrl: string): string {
  const guide = PROVIDER_ONBOARDING[provider];
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error(`${guide.label} URL must be a non-empty https:// URL.`);
  }
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:') {
    throw new Error(`${guide.label} URL must use https://.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`${guide.label} URL must not contain embedded credentials.`);
  }
  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  if (!guide.allowedHosts.includes(host)) {
    throw new Error(`${guide.label} URL host "${host}" is not an allowed official provider host.`);
  }
  return parsed.toString();
}

const VALID_STATUSES: ReadonlySet<ProviderAuthStatus> = new Set([
  'idle',
  'signup-guided',
  'pending',
  'authorized',
  'cancelled',
  'denied',
  'expired',
  'revoked',
  'error',
]);

function normalizeUserCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, 32);
  return trimmed || null;
}

function defaultIdleNote(provider: ProviderId, path: AccountPath): string {
  const guide = PROVIDER_ONBOARDING[provider];
  if (path === 'new') {
    return `Create your ${guide.label} account directly on ${guide.allowedHosts[0]}, then return here to authorize.`;
  }
  return `Use your existing ${guide.label} account to authorize directly on ${guide.allowedHosts[0]}.`;
}

function normalizeProviderEntry(provider: ProviderId, raw: unknown): ProviderStateEntry {
  const cleaned = sanitizePlainData(raw);
  const src = cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned)
    ? (cleaned as Record<string, unknown>)
    : {};
  const accountPath: AccountPath = src.accountPath === 'new' ? 'new' : 'existing';
  const rawStatus = typeof src.status === 'string' ? (src.status as ProviderAuthStatus) : 'idle';
  const status: ProviderAuthStatus = VALID_STATUSES.has(rawStatus) ? rawStatus : 'idle';

  let verificationUri: string | null = null;
  if (typeof src.verificationUri === 'string' && src.verificationUri.trim()) {
    try {
      verificationUri = validateProviderUrl(provider, src.verificationUri);
    } catch {
      verificationUri = null;
    }
  }

  const note = typeof src.note === 'string' && src.note.trim()
    ? src.note.trim().slice(0, 280)
    : defaultIdleNote(provider, accountPath);
  const summary = typeof src.summary === 'string' && src.summary.trim()
    ? src.summary.trim().slice(0, 120)
    : null;

  return Object.freeze({
    accountPath,
    status,
    note,
    verificationUri,
    userCode: status === 'pending' ? normalizeUserCode(src.userCode) : null,
    summary: status === 'authorized' ? summary : null,
  });
}

export function createOnboardingState(initial?: Partial<OnboardingState>): OnboardingState {
  const cleaned = sanitizePlainData(initial ?? {});
  const src = cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned)
    ? (cleaned as Record<string, unknown>)
    : {};
  return Object.freeze({
    github: normalizeProviderEntry('github', src.github),
    cloudflare: normalizeProviderEntry('cloudflare', src.cloudflare),
  });
}

function patchProvider(
  state: OnboardingState,
  provider: ProviderId,
  next: ProviderStateEntry,
): OnboardingState {
  return Object.freeze({
    ...state,
    [provider]: Object.freeze(next),
  });
}

export function selectAccountPath(
  state: OnboardingState,
  provider: ProviderId,
  path: AccountPath,
): OnboardingState {
  const current = state[provider];
  if (current.status === 'authorized') {
    return patchProvider(state, provider, {
      ...current,
      accountPath: path,
    });
  }
  const status: ProviderAuthStatus = path === 'new' ? 'signup-guided' : 'idle';
  return patchProvider(state, provider, {
    accountPath: path,
    status,
    note: defaultIdleNote(provider, path),
    verificationUri: null,
    userCode: null,
    summary: null,
  });
}

export function beginProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  details?: { verificationUri?: string; userCode?: string },
): OnboardingState {
  const guide = PROVIDER_ONBOARDING[provider];
  const verificationUri = details?.verificationUri
    ? validateProviderUrl(provider, details.verificationUri)
    : guide.authorizeUrl;
  const userCode = normalizeUserCode(details?.userCode);
  const note = userCode
    ? `Open ${verificationUri} and enter code ${userCode}. Waiting for your approval on ${guide.label}.`
    : `Waiting for your approval on ${guide.label} (${guide.allowedHosts[0]}). You can cancel anytime.`;
  return patchProvider(state, provider, {
    ...state[provider],
    status: 'pending',
    note,
    verificationUri,
    userCode,
    summary: null,
  });
}

export function completeProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  summary: string,
): OnboardingState {
  const guide = PROVIDER_ONBOARDING[provider];
  const cleanSummary = summary.trim().slice(0, 120) || 'Authorized';
  return patchProvider(state, provider, {
    ...state[provider],
    status: 'authorized',
    note: `${guide.label} authorized (${cleanSummary}). Tokens stay in native code and OS keychain only.`,
    verificationUri: null,
    userCode: null,
    summary: cleanSummary,
  });
}

export function cancelProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState {
  const guide = PROVIDER_ONBOARDING[provider];
  const detail = reason?.trim();
  return patchProvider(state, provider, {
    ...state[provider],
    status: 'cancelled',
    note: detail || `${guide.label} authorization cancelled. No credentials were stored; you can retry anytime.`,
    verificationUri: null,
    userCode: null,
    summary: null,
  });
}

export function denyProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState {
  const guide = PROVIDER_ONBOARDING[provider];
  const detail = reason?.trim();
  return patchProvider(state, provider, {
    ...state[provider],
    status: 'denied',
    note:
      detail ||
      `${guide.label} consent was denied on the provider screen. No permissions or billing changed; retry is optional.`,
    verificationUri: null,
    userCode: null,
    summary: null,
  });
}

export function expireProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState {
  const guide = PROVIDER_ONBOARDING[provider];
  const detail = reason?.trim();
  return patchProvider(state, provider, {
    ...state[provider],
    status: 'expired',
    note: detail || `${guide.label} authorization expired before approval. Start again when you are ready.`,
    verificationUri: null,
    userCode: null,
    summary: null,
  });
}

export function revokeProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState {
  const guide = PROVIDER_ONBOARDING[provider];
  const detail = reason?.trim();
  return patchProvider(state, provider, {
    ...state[provider],
    status: 'revoked',
    note: detail || `${guide.label} disconnected and native credentials cleared from OS keychain.`,
    verificationUri: null,
    userCode: null,
    summary: null,
  });
}

export function failProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  message: string,
): OnboardingState {
  const guide = PROVIDER_ONBOARDING[provider];
  const clean = message.trim().slice(0, 280) || `${guide.label} authorization could not complete.`;
  return patchProvider(state, provider, {
    ...state[provider],
    status: 'error',
    note: clean,
    verificationUri: null,
    userCode: null,
    summary: null,
  });
}

export function classifyProviderAuthError(
  provider: ProviderId,
  err: unknown,
): { outcome: ProviderAuthOutcome; message: string } {
  const guide = PROVIDER_ONBOARDING[provider];
  let kind = '';
  let rawMessage = '';

  if (err && typeof err === 'object') {
    const rec = err as { kind?: unknown; detail?: unknown; message?: unknown };
    kind = typeof rec.kind === 'string' ? rec.kind.trim().toLowerCase() : '';
    rawMessage = String(rec.detail ?? rec.message ?? kind ?? '');
  } else {
    rawMessage = String(err ?? '');
  }
  const lower = rawMessage.toLowerCase();

  if (kind === 'denied' || lower.includes('access_denied') || lower.includes('consent was denied') || lower.includes('declined')) {
    return {
      outcome: 'denied',
      message: `${guide.label} consent was denied on the provider screen. No permissions or billing changed; retry is optional.`,
    };
  }
  if (
    kind === 'cancelled' ||
    lower.includes('cancelled') ||
    lower.includes('canceled') ||
    lower.includes('replaced or disconnected')
  ) {
    return {
      outcome: 'cancelled',
      message: `${guide.label} authorization cancelled. No credentials were stored; you can retry anytime.`,
    };
  }
  if (
    kind === 'timed-out' ||
    lower.includes('expired_token') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('expired') ||
    /\b(?:http|status)\s*[:=]?\s*401\b|\b401\s+unauthorized\b/.test(lower) ||
    lower.includes('revoked') ||
    lower.includes('not connected') ||
    lower.includes('connect cloudflare first') ||
    lower.includes('connect github first') ||
    lower.includes('session expired')
  ) {
    return {
      outcome: 'expired',
      message: `${guide.label} authorization expired or was revoked. Start again when you are ready.`,
    };
  }

  return {
    outcome: 'error',
    message: rawMessage.trim() || `${guide.label} authorization could not complete. Retry when ready.`,
  };
}

export interface OnboardingWizardOptions {
  selectedClient?: string;
  githubRepoFullName?: string | null;
  githubSeededAt?: string | null;
  cloudflareAccountId?: string | null;
  cloudflareWorkerUrl?: string | null;
  cloudflareHealthCheckedAt?: string | null;
}

export function evaluateOnboardingWizard(
  _state: OnboardingState,
  opts: OnboardingWizardOptions = {},
): {
  wizardState: WizardState;
  progress: ReturnType<typeof evaluateWizardProgress>;
} {
  const wizardState = createWizardState({
    selectedClients: opts.selectedClient ? [opts.selectedClient] : [],
    github: {
      repoFullName: opts.githubRepoFullName ?? null,
      seededAt: opts.githubSeededAt ?? null,
    },
    cloudflare: {
      accountId: opts.cloudflareAccountId ?? null,
      workerUrl: opts.cloudflareWorkerUrl ?? null,
      healthCheckedAt: opts.cloudflareHealthCheckedAt ?? null,
    },
    pairing: {
      verifiedClients: [],
      verifiedAt: null,
    },
    play: {
      completedQuestIds: [],
      lastResultAt: null,
    },
  });
  return {
    wizardState,
    progress: evaluateWizardProgress(wizardState),
  };
}

export function createProviderOnboardingIpc(opts: {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  prefix?: string;
}): CharacterKitIpc {
  return createCharacterKitIpc({
    invoke: opts.invoke,
    prefix: opts.prefix ?? PLUGIN_PREFIX,
  });
}

const UNTESTED_EXPORT_LABEL =
  'Untested config export: run a live /mcp tool call inside this client to verify pairing.';

const CLIENT_SUBSCRIPTION_METADATA: Readonly<
  Record<
    string,
    {
      requirement: ClientDisclosure['subscriptionRequirement'];
      label: string;
      directoryPolicyNote?: string;
    }
  >
> = Object.freeze({
  chatgpt: {
    requirement: 'separate-paid-or-account',
    label: 'Requires your own separate OpenAI / ChatGPT account or subscription (not included with Webseidon).',
    directoryPolicyNote: ONBOARDING_BOUNDARIES.openAiDirectoryRefusal,
  },
  claude: {
    requirement: 'separate-paid-or-account',
    label: 'Requires your own separate Anthropic / Claude account or subscription (not included with Webseidon).',
  },
  vscode: {
    requirement: 'separate-paid-or-account',
    label: 'Requires your own separate GitHub Copilot or VS Code model account/subscription.',
  },
  grok: {
    requirement: 'separate-paid-or-account',
    label: 'Requires your own separate xAI / Grok or Cursor account/subscription.',
  },
  devin: {
    requirement: 'separate-paid-or-account',
    label: 'Requires your own separate Devin account or subscription.',
  },
  antigravity: {
    requirement: 'separate-paid-or-account',
    label: 'Requires your own separate Antigravity / Google AI account or subscription.',
  },
  m365: {
    requirement: 'separate-paid-or-account',
    label: 'Requires your own separate Microsoft 365 Copilot license or organization subscription.',
  },
  opencode: {
    requirement: 'own-model-or-local',
    label: 'Open-source client; connect your own separate model provider account or local model.',
  },
  goose: {
    requirement: 'own-model-or-local',
    label: 'Open-source client; connect your own separate model provider account or local model.',
  },
  zed: {
    requirement: 'own-model-or-local',
    label: 'Requires your own separate model provider account or local model configured in Zed.',
  },
  lmstudio: {
    requirement: 'own-model-or-local',
    label: 'Runs local models on your own hardware; any remote provider plan is separate.',
  },
  anythingllm: {
    requirement: 'own-model-or-local',
    label: 'Requires your own local model or separate model provider account.',
  },
  generic: {
    requirement: 'own-model-or-local',
    label: 'Requires a compatible Streamable HTTP MCP client and your own model provider or local model.',
  },
});

export const CLIENT_DISCLOSURES: ReadonlyArray<ClientDisclosure> = Object.freeze(
  DESKTOP_CLIENTS.map((client) => {
    const meta = CLIENT_SUBSCRIPTION_METADATA[client.id] ?? {
      requirement: 'own-model-or-local' as const,
      label: 'Requires your own separate provider account, subscription, or local model.',
    };
    return Object.freeze({
      clientId: client.id,
      label: client.label,
      verificationStatus: 'untested-export' as const,
      verificationLabel: UNTESTED_EXPORT_LABEL,
      subscriptionRequirement: meta.requirement,
      subscriptionLabel: meta.label,
      directMcpRequired: true as const,
      ...(meta.directoryPolicyNote ? { directoryPolicyNote: meta.directoryPolicyNote } : {}),
    });
  }),
);

const DISCLOSURE_BY_ID = new Map(CLIENT_DISCLOSURES.map((d) => [d.clientId, d]));

export function getClientDisclosure(clientId?: string): ClientDisclosure {
  const resolved = resolveClientId(clientId);
  return DISCLOSURE_BY_ID.get(resolved) ?? CLIENT_DISCLOSURES[0];
}
