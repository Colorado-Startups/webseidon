import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { ROOT } from './lib.mjs';

const MAPS = ['media', 'stage', 'reveal', 'open'];
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));
const OLD_ORIGIN = new RegExp(`SoulCraft-Org/${'lighthouse'}`);

function tableRows(markdown, headerPrefix, sectionHeader = '') {
  const start = sectionHeader ? markdown.indexOf(sectionHeader) : 0;
  assert.ok(start >= 0, `Missing section ${sectionHeader}`);
  const slice = markdown.slice(start);
  const idx = slice.indexOf(headerPrefix);
  assert.ok(idx >= 0, `Missing table ${headerPrefix} after ${sectionHeader}`);
  const lines = slice.slice(idx).split('\n').slice(2);
  const out = [];
  for (const line of lines) {
    if (!line.startsWith('|')) break;
    out.push(line.split('|').slice(1, -1).map((c) => c.trim()));
  }
  return out;
}

test('pack.json adds no tab and maps/ contains the four Bastion website process maps', () => {
  assert.deepEqual(json('pack.json'), { tabs: [] });
  assert.deepEqual(
    readdirSync(join(ROOT, 'maps')).filter((f) => f.endsWith('.json')).sort(),
    MAPS.map((id) => `${id}.json`).sort(),
  );
});

test('every map schema, rule_ref, and zero stale pack-origin reference passes', () => {
  for (const id of MAPS) {
    const raw = read(`maps/${id}.json`);
    assert.doesNotMatch(raw, OLD_ORIGIN);
    assert.doesNotMatch(raw, /\u2014| \u2013 /);
    const map = JSON.parse(raw);
    assert.equal(map.id, id);
    assert.ok(map.name && map.why && map.ideal);
    assert.ok(Array.isArray(map.sources) && map.sources.length >= 2);
    assert.ok(Array.isArray(map.critical_path) && map.critical_path.length >= 3);
    assert.ok(Array.isArray(map.steps) && map.steps.length >= 5);
    const stepIds = new Set(map.steps.map((s) => s.id));
    for (const cp of map.critical_path) assert.ok(stepIds.has(cp), `${id}: unknown critical_path ${cp}`);
    for (const step of map.steps) {
      assert.ok(step.id && step.name && step.actor && step.rule && step.metric && step.icon);
      assert.ok(Array.isArray(step.tools) && step.tools.length > 0);
      assert.match(step.rule_ref, /^https:\/\//);
      const localMatch = step.rule_ref.match(/^https:\/\/github\.com\/Colorado-Startups\/webseidon\/blob\/main\/([^#]+)/);
      if (localMatch) {
        assert.ok(existsSync(join(ROOT, localMatch[1])), `${id}.${step.id}: missing local rule_ref target ${localMatch[1]}`);
      }
    }
  }
});

test('maps/README.md matches every map table and step row in order', () => {
  const text = read('maps/README.md');
  assert.doesNotMatch(text, OLD_ORIGIN);
  assert.doesNotMatch(text, /\u2014| \u2013 /);
  assert.ok(text.includes('Pin `Colorado-Startups/webseidon@<sha>` in `quality/config.json`'));

  const summary = tableRows(text, '| Map |');
  assert.deepEqual(
    summary.map(([mapCell, steps]) => [mapCell.replace(/`/g, ''), Number(steps)]),
    MAPS.map((id) => [id, json(`maps/${id}.json`).steps.length]),
  );

  for (const id of MAPS) {
    const map = json(`maps/${id}.json`);
    assert.ok(text.includes(`## ${map.name}\n\n${map.why}.`), `${id}: missing section heading/why`);
    const rows = tableRows(text, '| Step |', `## ${map.name}\n`).map(([name, rule, metric]) => [
      name,
      rule,
      metric.replace(/^`|`$/g, ''),
    ]);
    assert.deepEqual(rows, map.steps.map((s) => [s.name, s.rule, s.metric]), id);
  }
});
