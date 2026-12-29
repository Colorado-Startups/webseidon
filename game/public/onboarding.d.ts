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

export const PLUGIN_PREFIX: string;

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

export function mountOnboardingUi(opts?: { initialClient?: string }): OnboardingUiController;
export function beginProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  details?: { verificationUri?: string; userCode?: string },
): OnboardingState;
export function completeProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  summary: string,
): OnboardingState;
export function cancelProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState;
export function denyProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState;
export function expireProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState;
export function revokeProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  reason?: string,
): OnboardingState;
export function failProviderAuth(
  state: OnboardingState,
  provider: ProviderId,
  message: string,
): OnboardingState;
export function classifyProviderAuthError(
  provider: ProviderId,
  err: unknown,
): { outcome: 'denied' | 'cancelled' | 'expired' | 'error'; message: string };
export function createProviderOnboardingIpc(opts: {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  prefix?: string;
}): {
  call<T = unknown>(command: string, args?: Record<string, unknown>): Promise<T>;
  cfConnect(): Promise<boolean>;
  cfDisconnect(): Promise<void>;
  cfAccounts(): Promise<Array<Record<string, unknown>>>;
  ghDeviceStart(): Promise<Record<string, unknown>>;
  ghDevicePoll(): Promise<Record<string, unknown>>;
  ghDisconnect(): Promise<void>;
  ghOrgs(): Promise<Array<Record<string, unknown>>>;
  fetchPublicHttps(url: string, maxBytes?: number | null): Promise<Record<string, unknown>>;
  stateLoad(): Promise<string | null>;
  stateSave(stateJson: string): Promise<void>;
  saveDownload(name: string, bytes: Uint8Array | number[]): Promise<string>;
};
