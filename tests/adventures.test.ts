import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ADVENTURES, ADVENTURE_WINGS, evaluateHarbor, toggleAdventureStep } from '../packages/core/index.ts';

test('8 Adventures cover F through K across Craft, Reach, and Fortress Wings', () => {
  assert.equal(ADVENTURE_WINGS.length, 3);
  assert.equal(ADVENTURES.length, 8);
  assert.deepEqual(
    ADVENTURES.map((a) => a.requirement),
    ['F', 'G', 'H', 'I', 'J', 'K', 'K', 'K'],
  );

  let steps: string[] = [];
  for (const adv of ADVENTURES) {
    for (const st of adv.steps) {
      steps = toggleAdventureStep(steps, st.id);
    }
  }
  const ev = evaluateHarbor({ completedAdventureSteps: steps });
  assert.equal(ev.completedAdventures, 8);
  assert.equal(ev.totalAdventures, 8);
  assert.ok(ev.adventureXp >= 1300);

  const toggledBack = toggleAdventureStep(steps, 'aeo-llms');
  const partial = evaluateHarbor({ completedAdventureSteps: toggledBack });
  assert.equal(partial.completedAdventures, 7);
});
