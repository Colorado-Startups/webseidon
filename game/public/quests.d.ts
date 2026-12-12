export * from './harbor-model.mjs';
export const QUESTS: ReadonlyArray<{ id: string; prong: string; title: string; summary: string; pts: number }>;
export const INITIAL_STATE: Record<string, unknown>;
export function computeScore(clearedBosses?: readonly string[]): { xp: number; maxXp: number; tier: string; hullShields: number };
export function buildBlueprint(raw?: Record<string, unknown>): ReturnType<typeof import('./harbor-model.mjs').evaluateHarbor>;
