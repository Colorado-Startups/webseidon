// GENERATED FROM game/client/ via node tools/build-studio.ts - DO NOT EDIT BY HAND.
// game/client/quests.entry.ts
import {
  ADVENTURES,
  ADVENTURE_WINGS,
  BOSS_AUDITS,
  DEFAULT_HARBOR_STATE,
  DESKTOP_CLIENTS,
  HARBOR_TIERS,
  SITE_CLASSES,
  VOYAGE_NODES,
  buildMcpSnippet,
  evaluateHarbor,
  exportHarborSnapshot,
  toggleAdventureStep,
  toggleBossAudit,
  toggleVoyageNode
} from "./harbor-model.mjs";
var QUESTS = BOSS_AUDITS.map((b) => ({
  id: b.id,
  prong: b.shield,
  title: b.monster,
  summary: b.summary,
  pts: b.xp
}));
var INITIAL_STATE = DEFAULT_HARBOR_STATE;
function computeScore(clearedBosses = []) {
  const ev = evaluateHarbor({ clearedBosses: [...clearedBosses] });
  return { xp: ev.xp, maxXp: ev.maxXp, tier: ev.tier.label, hullShields: ev.hullShields };
}
function buildBlueprint(raw = {}) {
  return evaluateHarbor(raw);
}
export {
  ADVENTURES,
  ADVENTURE_WINGS,
  BOSS_AUDITS,
  DEFAULT_HARBOR_STATE,
  DESKTOP_CLIENTS,
  HARBOR_TIERS,
  INITIAL_STATE,
  QUESTS,
  SITE_CLASSES,
  VOYAGE_NODES,
  buildBlueprint,
  buildMcpSnippet,
  computeScore,
  evaluateHarbor,
  exportHarborSnapshot,
  toggleAdventureStep,
  toggleBossAudit,
  toggleVoyageNode
};
