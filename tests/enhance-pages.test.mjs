import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import { enhancePages, FX_JS, injectHtml, readPublicSummary } from '../quality/enhance-pages.mjs';

function makeDomHarness({ reduced = false, initialStorage = {}, processMode = false } = {}) {
  const store = { ...initialStorage };
  const docListeners = {};
  class ClassList {
    constructor(el) { this.el = el; this.set = new Set(); }
    add(...c) { c.forEach((x) => this.set.add(x)); }
    remove(...c) { c.forEach((x) => this.set.delete(x)); }
    toggle(c, force) {
      if (force === undefined) return this.set.has(c) ? (this.set.delete(c), false) : (this.set.add(c), true);
      if (force) this.set.add(c); else this.set.delete(c);
      return force;
    }
    contains(c) { return this.set.has(c); }
  }
  class El {
    constructor(tag, opts = {}) {
      this.tagName = tag.toUpperCase();
      this.id = opts.id || '';
      this.dataset = { ...(opts.dataset || {}) };
      this.attrs = { ...(opts.attrs || {}) };
      this.classList = new ClassList(this);
      (opts.classes || []).forEach((c) => this.classList.add(c));
      this.children = [];
      this.parent = null;
      this.hidden = Boolean(opts.hidden);
      this.style = {};
      this.textContent = opts.textContent || '';
      this.value = opts.value || '';
      this.listeners = {};
      this.width = 460;
      this.height = 198;
      this._innerHTML = '';
    }
    set className(v) { this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get className() { return [...this.classList.set].join(' '); }
    set innerHTML(v) { this._innerHTML = String(v); }
    get innerHTML() { return this._innerHTML; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    append(...els) { els.forEach((e) => { e.parent = this; this.children.push(e); }); }
    prepend(el) { el.parent = this; this.children.unshift(el); }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    click() {
      const ev = { target: this, preventDefault() {} };
      (this.listeners.click || []).forEach((fn) => fn(ev));
      if (this.onclick) this.onclick(ev);
      (docListeners.click || []).forEach((fn) => fn(ev));
    }
    matchesSelector(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        if (s === '#wfx-pause' || s === '#wfx-search' || s === '#wfx-canvas' || s === '#wfx-frame' || s === '#wfx-bars') return this.id === s.slice(1);
        if (s === 'main') return this.tagName === 'MAIN';
        if (s === 'section.map') return this.tagName === 'SECTION' && this.classList.contains('map');
        if (s === 'article.panel[data-step]' || s === 'section[data-step]') {
          const tag = s.startsWith('article') ? 'ARTICLE' : 'SECTION';
          return this.tagName === tag && 'step' in this.dataset && (!s.includes('.panel') || this.classList.contains('panel'));
        }
        if (s === '.t-step[data-step]') return this.classList.contains('t-step') && 'step' in this.dataset;
        if (s === ".t-step[aria-current='step']") return this.classList.contains('t-step') && this.attrs['aria-current'] === 'step';
        if (s === '.stepbar button[data-step]') return this.tagName === 'BUTTON' && this.parent?.classList.contains('stepbar') && 'step' in this.dataset;
        if (s === ".lanefilter button[aria-pressed='true']") return this.tagName === 'BUTTON' && this.parent?.classList.contains('lanefilter') && this.attrs['aria-pressed'] === 'true';
        if (s === '.t-step' || s === '.stepbar button' || s === '.lanefilter button') return this.closest(s) === this;
        return false;
      });
    }
    closest(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        if (s === '.t-step') return this.classList.contains('t-step');
        if (s === '.stepbar button') return this.tagName === 'BUTTON' && this.parent?.classList.contains('stepbar');
        if (s === '.lanefilter button') return this.tagName === 'BUTTON' && this.parent?.classList.contains('lanefilter');
        return false;
      }) ? this : null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        if (n.matchesSelector(sel)) out.push(n);
        n.children.forEach(walk);
      };
      this.children.forEach(walk);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }

  const root = new El('html');
  const body = new El('body');
  const main = new El('main');
  root.append(body);
  body.append(main);

  let laneButtons = [], trailLinks = [], stepButtons = [], panels = [], mapEl = null;
  if (processMode) {
    mapEl = new El('section', { classes: ['map'], dataset: { map: 'media' } });
    const lf = new El('div', { classes: ['lanefilter'] });
    const btnAll = new El('button', { dataset: { actor: '' }, attrs: { 'aria-pressed': 'true' } });
    const btnCi = new El('button', { dataset: { actor: 'ci' }, attrs: { 'aria-pressed': 'false' } });
    lf.append(btnAll, btnCi);
    laneButtons = [btnAll, btnCi];

    const tr1 = new El('a', { classes: ['t-step'], dataset: { step: 'record', actor: 'worker' }, attrs: { 'aria-current': 'step' } });
    const tr2 = new El('a', { classes: ['t-step'], dataset: { step: 'budget', actor: 'ci' } });
    const tr3 = new El('a', { classes: ['t-step'], dataset: { step: 'alt', actor: 'ci' } });
    trailLinks = [tr1, tr2, tr3];

    const bar = new El('div', { classes: ['stepbar'] });
    const sb1 = new El('button', { dataset: { step: 'record' } });
    const sb2 = new El('button', { dataset: { step: 'budget' } });
    const sb3 = new El('button', { dataset: { step: 'alt' } });
    bar.append(sb1, sb2, sb3);
    stepButtons = [sb1, sb2, sb3];

    const p1 = new El('article', { classes: ['panel'], dataset: { step: 'record' }, textContent: 'Record image licence for art', hidden: false });
    const p2 = new El('article', { classes: ['panel'], dataset: { step: 'budget' }, textContent: 'Check budget and pause notice', hidden: true });
    const p3 = new El('article', { classes: ['panel'], dataset: { step: 'alt' }, textContent: 'Verify media licence in CI', hidden: true });
    panels = [p1, p2, p3];
    mapEl.append(lf, tr1, tr2, tr3, bar, p1, p2, p3);
    main.append(mapEl);
  }

  let pauseBtn, searchInput, canvas, frame, bars;
  const ctx2d = { clearRect() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {} };
  const fakeDeck = new El('section', { id: 'webseidon-deck' });
  fakeDeck.querySelector = (s) => (s === 'video' ? { pause() {}, play() { return Promise.resolve(); } } : El.prototype.querySelector.call(fakeDeck, s));
  const doc = {
    documentElement: root,
    body,
    createElement() {
      pauseBtn = new El('button', { id: 'wfx-pause' });
      searchInput = new El('input', { id: 'wfx-search' });
      frame = new El('div', { id: 'wfx-frame' });
      bars = new El('div', { id: 'wfx-bars' });
      canvas = new El('canvas', { id: 'wfx-canvas' });
      canvas.getContext = () => ctx2d;
      return fakeDeck;
    },
    getElementById(id) {
      return ({ 'wfx-pause': pauseBtn, 'wfx-search': searchInput, 'wfx-canvas': canvas, 'wfx-frame': frame, 'wfx-bars': bars })[id] || null;
    },
    querySelectorAll(sel) {
      if (sel === '#wfx-quick button' || sel === '#wfx-states button') return [];
      return main.querySelectorAll(sel);
    },
    querySelector(sel) {
      if (sel === 'main') return main;
      return main.querySelector(sel);
    },
    addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
  };

  // Register Bastion Process behavior before FX_JS so event order matches the live page.
  if (processMode) {
    doc.addEventListener('click', (e) => {
      const lane = e.target.closest('.lanefilter button');
      if (lane) {
        const actor = lane.dataset.actor;
        laneButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.actor === actor)));
        trailLinks.forEach((a) => a.classList.toggle('off', Boolean(actor) && a.dataset.actor !== actor));
        const of = Object.fromEntries(trailLinks.map((a) => [a.dataset.step, a.dataset.actor]));
        stepButtons.forEach((b) => { b.hidden = Boolean(actor) && of[b.dataset.step] !== actor; });
        const cur = trailLinks.find((a) => a.getAttribute('aria-current') === 'step')?.dataset.step;
        panels.forEach((p) => { p.hidden = p.dataset.step !== cur; });
        return;
      }
      const stepEl = e.target.closest('.t-step, .stepbar button');
      if (stepEl) {
        const step = stepEl.dataset.step;
        trailLinks.forEach((a) => {
          if (a.dataset.step === step) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
        });
        panels.forEach((p) => { p.hidden = p.dataset.step !== step; });
      }
    });
  }

  runInNewContext(FX_JS, {
    document: doc,
    matchMedia: () => ({ matches: reduced }),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    queueMicrotask,
    addEventListener: () => {},
    dispatchEvent: () => {},
    Event: class { constructor(t) { this.type = t; } },
  });

  return { root, store, pauseBtn, searchInput, laneButtons, trailLinks, stepButtons, panels, mapEl };
}

test('injectHtml adds assets cleanly and stays idempotent across re-runs', () => {
  const html = '<html><head><title>Webseidon</title></head><body><main></main></body></html>';
  const once = injectHtml(html, { measured: 187, total: 257, master: 94 });
  assert.ok(once.includes('<!-- webseidon-fx -->'));
  assert.ok(once.includes('webseidon-fx.css'));
  assert.ok(once.includes('webseidon-fx.js'));
  assert.ok(once.includes('"master":94'));
  const twice = injectHtml(once, { measured: 187, total: 257, master: 94 });
  assert.equal(twice.match(/<!-- webseidon-fx -->/g)?.length, 1);
});

test('enhancePages copies Webseidon media, writes scripts, and upgrades every HTML page', () => {
  const dir = mkdtempSync(join(tmpdir(), 'webseidon-enhance-'));
  try {
    const dist = join(dir, 'dist');
    const assets = join(dir, 'docs');
    const runFile = join(dir, 'latest.json');
    mkdirSync(dist, { recursive: true });
    mkdirSync(assets, { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<html><head></head><body><main></main></body></html>');
    writeFileSync(join(dist, 'process.html'), '<html><head></head><body><main></main></body></html>');
    writeFileSync(join(assets, 'webseidon-hero.png'), 'png');
    writeFileSync(join(assets, 'webseidon-icon.png'), 'png');
    writeFileSync(join(assets, 'webseidon-hero-loop.mp4'), 'mp4');
    writeFileSync(runFile, JSON.stringify({
      score: 94.2,
      metrics: { a: { value: 1 }, b: { value: null }, c: { value: 100 } },
    }));

    assert.deepEqual(readPublicSummary(runFile), { measured: 2, total: 3, master: 94 });
    const res = enhancePages({ dist, assets, runFile });
    assert.equal(res.updated, 2);
    assert.ok(existsSync(join(dist, 'webseidon-fx.css')));
    assert.ok(existsSync(join(dist, 'webseidon-fx.js')));
    assert.ok(existsSync(join(dist, 'webseidon-hero.png')));
    assert.ok(existsSync(join(dist, 'webseidon-icon.png')));
    assert.ok(existsSync(join(dist, 'webseidon-hero-loop.mp4')));
    const out = readFileSync(join(dist, 'index.html'), 'utf8');
    assert.ok(out.includes('webseidon-icon.png'));
    assert.ok(out.includes('"measured":2'));
    const js = readFileSync(join(dist, 'webseidon-fx.js'), 'utf8');
    assert.ok(js.includes('Pause motion'));
    assert.ok(js.includes('aria-pressed'));
    assert.ok(js.includes('article.panel[data-step]'));
    assert.ok(js.includes('storedMotion !== "live-reduced"'));
    const css = readFileSync(join(dist, 'webseidon-fx.css'), 'utf8');
    assert.ok(css.includes('html[data-motion="paused"] *'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('saved normal-motion resume does not override a later OS reduced-motion setting', () => {
  const normalSession = makeDomHarness({ reduced: false });
  assert.equal(normalSession.root.dataset.motion, 'live');
  normalSession.pauseBtn.click();
  assert.equal(normalSession.store['wfx-motion'], 'paused');
  normalSession.pauseBtn.click();
  assert.equal(normalSession.store['wfx-motion'], 'live');

  // OS turns reduced motion ON later: saved "live" must start paused unless resumed while reduced.
  const reducedLater = makeDomHarness({ reduced: true, initialStorage: normalSession.store });
  assert.equal(reducedLater.root.dataset.motion, 'paused');

  // Explicit resume while reduced motion IS active writes "live-reduced" and persists on reload.
  reducedLater.pauseBtn.click();
  assert.equal(reducedLater.store['wfx-motion'], 'live-reduced');
  assert.equal(reducedLater.root.dataset.motion, 'live');
  const reducedReload = makeDomHarness({ reduced: true, initialStorage: reducedLater.store });
  assert.equal(reducedReload.root.dataset.motion, 'live');
});

test('Process lane filter composes with telemetry search and persists across step navigation', async () => {
  const h = makeDomHarness({ processMode: true });
  const setSearch = (val) => {
    h.searchInput.listeners.input[0]({ target: { value: val } });
  };

  // Select CI lane: Worker step ("record") should dim/hide.
  h.laneButtons[1].click();
  assert.equal(h.stepButtons[0].hidden, true);
  assert.equal(h.stepButtons[1].hidden, false);

  // Search for "licence": Worker panel, step button, and trail link stay hidden because CI lane is selected.
  setSearch('licence');
  assert.equal(h.panels[0].hidden, true);
  assert.equal(h.panels[1].hidden, true);
  assert.equal(h.panels[2].hidden, false);
  assert.equal(h.stepButtons[0].hidden, true);
  assert.equal(h.trailLinks[0].classList.contains('off'), true);
  assert.equal(h.stepButtons[2].hidden, false);

  // Click a nonmatching step ("budget") while search is active: active filter still holds.
  h.trailLinks[1].click();
  await Promise.resolve();
  assert.equal(h.panels[1].hidden, true);
  assert.equal(h.panels[2].hidden, false);
  assert.equal(h.stepButtons[0].hidden, true);

  // Click Everyone lane while search is active: both matching panels and Worker button appear.
  h.laneButtons[0].click();
  await Promise.resolve();
  assert.equal(h.panels[0].hidden, false);
  assert.equal(h.panels[2].hidden, false);
  assert.equal(h.stepButtons[0].hidden, false);

  // Query matching only another lane ("art" on Worker) keeps map visible so visitor can switch back to Everyone.
  h.laneButtons[1].click();
  await Promise.resolve();
  setSearch('art');
  assert.equal(h.mapEl.hidden, false);
  assert.equal(h.panels.every((p) => p.hidden), true);
  h.laneButtons[0].click();
  await Promise.resolve();
  assert.equal(h.panels[0].hidden, false);

  // Re-select CI lane while search is active, then clear search: CI lane persists and opens newly selected "budget".
  h.laneButtons[1].click();
  await Promise.resolve();
  setSearch('');
  assert.equal(h.stepButtons[0].hidden, true);
  assert.equal(h.trailLinks[0].classList.contains('off'), true);
  assert.equal(h.stepButtons[1].hidden, false);
  assert.equal(h.stepButtons[2].hidden, false);
  assert.equal(h.panels[1].hidden, false);
  assert.equal(h.panels[0].hidden, true);
});
