import {
  ADVENTURES,
  BOSS_AUDITS,
  DEFAULT_HARBOR_STATE,
  DESKTOP_CLIENTS,
  SITE_CLASSES,
  VOYAGE_NODES,
  buildMcpSnippet,
  evaluateHarbor,
  exportHarborSnapshot,
  toggleAdventureStep,
  toggleBossAudit,
  toggleVoyageNode,
} from './harbor-model.mjs';

export {
  ADVENTURES,
  BOSS_AUDITS,
  DEFAULT_HARBOR_STATE,
  DESKTOP_CLIENTS,
  SITE_CLASSES,
  VOYAGE_NODES,
  buildMcpSnippet,
  evaluateHarbor,
  exportHarborSnapshot,
  toggleAdventureStep,
  toggleBossAudit,
  toggleVoyageNode,
};

export const QUESTS = BOSS_AUDITS.map((b) => ({
  id: b.id,
  prong: b.shield,
  title: b.monster,
  summary: b.summary,
  pts: b.xp,
}));

export const INITIAL_STATE = DEFAULT_HARBOR_STATE;

export function computeScore(clearedBosses = []) {
  const ev = evaluateHarbor({ clearedBosses });
  return { xp: ev.xp, maxXp: ev.maxXp, tier: ev.tier.label, hullShields: ev.hullShields };
}

export function buildBlueprint(raw = {}) {
  return evaluateHarbor(raw);
}
