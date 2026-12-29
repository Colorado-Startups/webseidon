import type { OnboardingUiController } from './onboarding.js';

export const DEFAULT_STUDIO_URL: string;
export interface DesktopBridgeHandle {
  persist(): Promise<void>;
  saveFile(name: string, bytes: Uint8Array): Promise<string | null>;
}
export function normalizeAttachUrl(raw: string): string;
export function initDesktopBridge(opts: {
  tauri: { invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> };
  state: Record<string, unknown> & {
    siteClass: string;
    siteName: string;
    workersUrl: string;
    client: string;
    expressMode: boolean;
    completedNodes: string[];
    clearedBosses: string[];
    completedAdventureSteps: string[];
  };
  refresh: () => void;
  onboarding?: OnboardingUiController | null;
}): Promise<DesktopBridgeHandle>;
