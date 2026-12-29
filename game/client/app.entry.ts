import {
  ADVENTURE_WINGS,
  BOSS_AUDITS,
  DEFAULT_HARBOR_STATE,
  DESKTOP_CLIENTS,
  SITE_CLASSES,
  VOYAGE_NODES,
  evaluateHarbor,
  exportHarborSnapshot,
  toggleAdventureStep,
  toggleBossAudit,
  toggleVoyageNode,
} from '../public/quests.js';

interface StudioState {
  [key: string]: unknown;
  siteClass: string;
  siteName: string;
  workersUrl: string;
  client: string;
  expressMode: boolean;
  completedNodes: string[];
  clearedBosses: string[];
  completedAdventureSteps: string[];
  mode: string;
  angle: number;
  pitch: number;
  paused: boolean;
}

const MODES = [
  { id: 'trident', label: 'Trident Core' },
  { id: 'voyage', label: '5-Node Voyage' },
  { id: 'bosses', label: 'Boss Audits' },
  { id: 'mcp', label: 'Remote /mcp' },
] as const;

const POINTS: ReadonlyArray<readonly [number, number, number]> = [
  [0, -1.4, 0], [0, 1.3, 0], [-0.8, -0.5, 0], [0.8, -0.5, 0],
  [-0.8, -1.25, 0], [0.8, -1.25, 0], [0, 0.25, 0.85], [0, 0.25, -0.85],
];

const EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [2, 3], [2, 4], [3, 5], [1, 6], [1, 7], [6, 3], [7, 2], [6, 2], [7, 3],
];

function readJsonChunk(buffer: ArrayBuffer, view: DataView) {
  if (buffer.byteLength < 20) throw new Error('File too small for glTF binary');
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Not a valid .glb binary');
  if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error('Missing glTF JSON chunk');
  const jsonLen = view.getUint32(12, true);
  if (jsonLen > buffer.byteLength - 20) throw new Error('Corrupt glTF JSON chunk length');
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen))) as {
    meshes?: Array<{ primitives?: Array<{ indices?: number }> }>;
    accessors?: Array<{ count?: number }>;
  };
}

export function parseGlbHeader(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const gltf = readJsonChunk(buffer, view);
  const acc = gltf.accessors ?? [];
  let tris = 0;
  for (const m of gltf.meshes ?? []) {
    for (const p of m.primitives ?? []) {
      const count = p.indices === undefined ? 0 : acc[p.indices]?.count;
      if (typeof count === 'number' && Number.isFinite(count) && count > 0) tris += Math.floor(count / 3);
    }
  }
  return { version: view.getUint32(4, true), bytes: buffer.byteLength, meshes: (gltf.meshes ?? []).length, tris };
}

export function renderStageFrame(ctx: CanvasRenderingContext2D, angle: number): void {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#005de0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2 + 54, 108, 22, 0, 0, Math.PI * 2);
  ctx.stroke();

  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const pts = POINTS.map(([x, y, z]) => {
    const scale = 74 / (3.1 - (x * sa + z * ca) * 0.45);
    return [w / 2 + (x * ca - z * sa) * scale, h / 2 + y * scale] as const;
  });
  ctx.strokeStyle = '#001970';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const [a, b] of EDGES) {
    ctx.moveTo(pts[a][0], pts[a][1]);
    ctx.lineTo(pts[b][0], pts[b][1]);
  }
  ctx.stroke();
}

function el<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function renderMeters(boxId: string, rows: ReadonlyArray<{ label: string; valueText: string; num: number }>, maxVal: number): void {
  const box = el<HTMLElement>(boxId);
  if (!box) return;
  box.replaceChildren(...rows.map((r) => {
    const card = document.createElement('div');
    card.className = 'prong-meter';
    const head = document.createElement('div');
    head.className = 'prong-head';
    const label = document.createElement('span');
    label.textContent = r.label;
    const val = document.createElement('span');
    val.className = 'mono';
    val.textContent = r.valueText;
    head.append(label, val);
    const track = document.createElement('div');
    track.className = 'prong-track';
    const fill = document.createElement('div');
    fill.className = 'prong-fill';
    fill.style.width = `${Math.max(8, Math.round((r.num / maxVal) * 100))}%`;
    track.appendChild(fill);
    card.append(head, track);
    return card;
  }));
}

function mountAdventureTree(state: StudioState, refresh: () => void): void {
  const host = el<HTMLElement>('adventureList');
  if (!host) return;
  const cols = ADVENTURE_WINGS.map((wing) => {
    const col = document.createElement('div');
    col.className = 'wing-card';
    const h = document.createElement('h3');
    h.dataset.wing = wing.id;
    h.textContent = `${wing.label} · Preview`;
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = wing.summary;
    col.append(h, p);

    for (const adv of evaluateHarbor(state).adventures.filter((a) => a.wing === wing.id)) {
      const wrap = document.createElement('div');
      wrap.className = 'adv-branch';
      wrap.dataset.adv = adv.id;
      const head = document.createElement('div');
      head.className = 'quest-title';
      const title = document.createElement('span');
      title.textContent = `${adv.order}. ${adv.title}`;
      const prog = document.createElement('span');
      prog.className = 'pill';
      prog.dataset.advProg = adv.id;
      head.append(title, prog);
      wrap.appendChild(head);

      for (const st of adv.steps) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.advStep = st.id;
        btn.dataset.advTitle = `${st.label} (${st.outputFile})`;
        btn.className = 'quest-btn adv-step';
        btn.onclick = () => {
          if (!new Set(state.completedNodes).has('node-adventures')) return;
          state.completedAdventureSteps = toggleAdventureStep(state.completedAdventureSteps, st.id);
          refresh();
        };
        wrap.appendChild(btn);
      }
      col.appendChild(wrap);
    }
    return col;
  });
  host.replaceChildren(...cols);
}

function updateAdventureTree(ev: ReturnType<typeof evaluateHarbor>): void {
  const host = el<HTMLElement>('adventureList');
  if (!host) return;
  const unlocked = new Set(ev.state.completedNodes).has('node-adventures');
  host.querySelectorAll<HTMLElement>('[data-wing]').forEach((h) => {
    const wing = ADVENTURE_WINGS.find((w) => w.id === h.dataset.wing);
    if (wing) h.textContent = `${wing.label} · ${unlocked ? 'Unlocked' : 'Preview (complete Node 5 to unlock)'}`;
  });
  for (const adv of ev.adventures) {
    host.querySelector<HTMLElement>(`[data-adv="${adv.id}"]`)?.classList.toggle('active', adv.completed);
    const prog = host.querySelector<HTMLElement>(`[data-adv-prog="${adv.id}"]`);
    if (prog) prog.textContent = `${adv.completedCount}/${adv.totalCount} (+${adv.xpReward} XP)`;
    for (const st of adv.steps) {
      const btn = host.querySelector<HTMLButtonElement>(`[data-adv-step="${st.id}"]`);
      if (!btn) continue;
      const done = Boolean(st.done);
      btn.disabled = !unlocked;
      btn.classList.toggle('active', done);
      btn.setAttribute('aria-pressed', String(done));
      btn.textContent = `${done ? '[Done]' : '[Todo]'} ${btn.dataset.advTitle ?? st.label}`;
    }
  }
}

function mountBossCards(state: StudioState, refresh: () => void): void {
  const host = el<HTMLElement>('questList');
  if (!host) return;
  host.replaceChildren(...evaluateHarbor(state).bosses.map((b) => {
    const card = document.createElement('div');
    card.className = 'quest-btn boss-card';
    card.dataset.bossCard = b.id;
    const head = document.createElement('div');
    head.className = 'quest-title';
    const title = document.createElement('button');
    title.type = 'button';
    title.className = 'boss-toggle';
    title.dataset.q = b.id;
    title.onclick = () => {
      state.clearedBosses = toggleBossAudit(state.clearedBosses, b.id);
      refresh();
    };
    const badge = document.createElement('span');
    badge.className = 'pill';
    badge.dataset.bossBadge = b.id;
    head.append(title, badge);

    const track = document.createElement('div');
    track.className = 'prong-track';
    const fill = document.createElement('div');
    fill.className = 'prong-fill';
    fill.dataset.bossFill = b.id;
    track.appendChild(fill);

    const summary = document.createElement('p');
    summary.className = 'muted';
    summary.textContent = b.summary;

    const promptRow = document.createElement('div');
    promptRow.className = 'prompt-row';
    const code = document.createElement('span');
    code.className = 'mono';
    code.textContent = b.weakSpotPrompt;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn btn-xs';
    copy.textContent = 'Copy Prompt';
    copy.onclick = () => {
      void navigator.clipboard?.writeText(b.weakSpotPrompt);
      copy.textContent = 'Copied';
      setTimeout(() => { copy.textContent = 'Copy Prompt'; }, 1200);
    };
    promptRow.append(code, copy);

    card.append(head, track, summary, promptRow);
    return card;
  }));
}

function updateBossCards(ev: ReturnType<typeof evaluateHarbor>): void {
  const host = el<HTMLElement>('questList');
  if (!host) return;
  for (const b of ev.bosses) {
    host.querySelector<HTMLElement>(`[data-boss-card="${b.id}"]`)?.classList.toggle('active', b.verified);
    const btn = host.querySelector<HTMLButtonElement>(`[data-q="${b.id}"]`);
    if (btn) {
      btn.setAttribute('aria-pressed', String(b.claimed || b.verified));
      const label = b.verified ? '[Shield Verified]' : b.claimed ? '[Checklist Marked]' : '[Boss Guarding]';
      btn.textContent = `${label} ${b.monster} (${b.shield})`;
    }
    const badge = host.querySelector<HTMLElement>(`[data-boss-badge="${b.id}"]`);
    if (badge) badge.textContent = `HP ${b.hpRemaining}/${b.hpMax} · +${b.xp} XP`;
    const fill = host.querySelector<HTMLElement>(`[data-boss-fill="${b.id}"]`);
    if (fill) fill.style.width = `${Math.round((b.hpRemaining / Math.max(1, b.hpMax)) * 100)}%`;
  }
}

function triggerDownload(name: string, bytes: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function syncUi(state: StudioState, refresh: () => void): string {
  const ev = evaluateHarbor(state);
  const xpBadge = el<HTMLElement>('xpBadge');
  if (xpBadge) xpBadge.textContent = `${ev.tier.label} · ${ev.totalScoreXp} XP (${ev.voyagePct}%)`;
  const flame = el<HTMLElement>('flameBadge');
  if (flame) flame.textContent = `Flame: ${ev.flame.weeklyStreak} wk`;

  const exp = el<HTMLButtonElement>('expressToggle');
  if (exp) {
    exp.textContent = ev.state.expressMode ? 'Express Mode: On' : 'Express Mode: Off';
    exp.setAttribute('aria-pressed', String(ev.state.expressMode));
    exp.classList.toggle('active', ev.state.expressMode);
  }

  const done = new Set(ev.state.completedNodes);
  el<HTMLElement>('voyageBar')?.replaceChildren(...VOYAGE_NODES.map((n) => {
    const pill = document.createElement('div');
    pill.className = `voyage-pill${done.has(n.id) ? ' done' : ''}`;
    pill.textContent = `${n.order}. ${n.title}`;
    return pill;
  }));

  document.querySelectorAll<HTMLButtonElement>('#modeButtons [data-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });
  document.querySelectorAll<HTMLButtonElement>('#voyageList [data-node]').forEach((b) => {
    const n = VOYAGE_NODES.find((x) => x.id === b.dataset.node);
    const on = Boolean(n && done.has(n.id));
    b.classList.toggle('active', on);
    const span = b.querySelector('[data-role="title"]');
    if (span && n) span.textContent = `${on ? '[Complete]' : '[Pending]'} ${n.order}. ${n.title}`;
  });

  updateAdventureTree(ev);
  updateBossCards(ev);

  const bossSet = new Set(ev.bosses.filter((b) => b.cleared).map((b) => b.id));
  renderMeters(
    'prongMeters',
    BOSS_AUDITS.map((b) => ({ label: b.shield, valueText: bossSet.has(b.id) ? `+${b.xp}` : `0/${b.xp}`, num: bossSet.has(b.id) ? 1 : 0 })),
    1,
  );
  renderMeters(
    'clockMeters',
    ev.clocks.map((c) => ({ label: c.label, valueText: `${c.filled}/${c.segments}`, num: c.filled })),
    4,
  );

  const out = el<HTMLElement>('blueprintOut');
  if (out) {
    out.textContent = JSON.stringify(
      { voyagePct: ev.voyagePct, tier: ev.tier.label, hullShields: ev.hullShields, adventureXp: ev.adventureXp, mcp: ev.mcp, snapshot: exportHarborSnapshot(state) },
      null,
      2,
    );
  }
  return ev.tier.id;
}

export function resolveStudioOrigin(loc: { protocol?: string; hostname?: string; origin?: string } | undefined): string {
  if (
    loc
    && loc.origin
    && (loc.protocol === 'https:' || (loc.protocol === 'http:' && (loc.hostname === '127.0.0.1' || loc.hostname === 'localhost')))
  ) {
    return loc.origin;
  }
  return 'https://webseidon-game.coloradostartups.workers.dev';
}

function applyMotionState(paused: boolean, btn: HTMLButtonElement | null): void {
  if (paused) document.documentElement.dataset.motion = 'paused';
  else document.documentElement.removeAttribute('data-motion');
  if (btn) {
    btn.setAttribute('aria-pressed', String(paused));
    btn.textContent = 'Pause motion';
  }
}

if (typeof document !== 'undefined') {
  let initialPaused = false;
  try {
    const stored = localStorage.getItem('motion');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    initialPaused = stored === 'paused' || (stored === null && reduce);
  } catch {}

  const liveOrigin = resolveStudioOrigin(typeof location === 'object' ? location : undefined);

  const state: StudioState = {
    ...DEFAULT_HARBOR_STATE,
    workersUrl: liveOrigin,
    mode: 'trident',
    angle: 0.4,
    pitch: -0.14,
    paused: initialPaused,
  };

  const canvas = el<HTMLCanvasElement>('stageCanvas');
  const canvas2d = el<HTMLCanvasElement>('stage2dCanvas');
  const motionBtn = el<HTMLButtonElement>('motionToggle');
  let glRenderer: { render(angle: number, pitch?: number, tierId?: string): void; dispose(): void } | null = null;
  let currentTier = 'tidepool';
  let bridge: { persist(): Promise<void>; saveFile(name: string, bytes: Uint8Array): Promise<string | null> } | null = null;
  let onboarding: { updateClient(id: string): void } | null = null;
  let persistReady = false;

  const draw = () => {
    if (glRenderer && canvas) {
      canvas.hidden = false;
      if (canvas2d) canvas2d.hidden = true;
      glRenderer.render(state.angle, state.pitch, currentTier);
    } else if (canvas2d) {
      if (canvas) canvas.hidden = true;
      canvas2d.hidden = false;
      const ctx = canvas2d.getContext('2d');
      if (ctx) renderStageFrame(ctx, state.angle);
    }
  };
  const refresh = () => {
    currentTier = syncUi(state, refresh);
    draw();
    if (persistReady && bridge) void bridge.persist();
  };

  applyMotionState(state.paused, motionBtn);

  const modeBox = el<HTMLElement>('modeButtons');
  for (const m of MODES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mode = m.id;
    b.className = 'btn';
    b.textContent = m.label;
    b.onclick = () => { state.mode = m.id; state.angle += 0.45; refresh(); };
    modeBox?.appendChild(b);
  }

  const vList = el<HTMLElement>('voyageList');
  for (const n of VOYAGE_NODES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.node = n.id;
    b.className = 'quest-btn';
    const top = document.createElement('div');
    top.className = 'quest-title';
    const tSpan = document.createElement('span');
    tSpan.dataset.role = 'title';
    const pct = document.createElement('span');
    pct.textContent = '+20%';
    top.append(tSpan, pct);
    const sub = document.createElement('div');
    sub.className = 'muted';
    sub.textContent = n.summary;
    b.append(top, sub);
    b.onclick = () => { state.completedNodes = toggleVoyageNode(state.completedNodes, n.id); refresh(); };
    vList?.appendChild(b);
  }
  mountAdventureTree(state, refresh);
  mountBossCards(state, refresh);

  const classSel = el<HTMLSelectElement>('classSelect');
  if (classSel) {
    for (const c of SITE_CLASSES) classSel.add(new Option(c.label, c.id));
    classSel.value = state.siteClass;
    classSel.onchange = () => { state.siteClass = classSel.value; refresh(); };
  }

  const clientSel = el<HTMLSelectElement>('clientSelect');
  if (clientSel) {
    for (const c of DESKTOP_CLIENTS) clientSel.add(new Option(c.label, c.id));
    clientSel.value = state.client;
    clientSel.onchange = () => { state.client = clientSel.value; onboarding?.updateClient(state.client); refresh(); };
  }

  el<HTMLButtonElement>('expressToggle')?.addEventListener('click', () => { state.expressMode = !state.expressMode; refresh(); });
  el<HTMLButtonElement>('themeToggle')?.addEventListener('click', () => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'contrast' ? 'light' : 'contrast';
  });
  el<HTMLButtonElement>('copyBtn')?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(el<HTMLElement>('blueprintOut')?.textContent ?? '');
  });
  el<HTMLButtonElement>('downloadBtn')?.addEventListener('click', () => {
    const jsonStr = JSON.stringify(exportHarborSnapshot(state), null, 2);
    if (bridge) void bridge.saveFile('harbor.json', new TextEncoder().encode(jsonStr));
    else triggerDownload('harbor.json', jsonStr, 'application/json');
  });
  el<HTMLButtonElement>('zipBtn')?.addEventListener('click', async () => {
    const snap = exportHarborSnapshot(state);
    const { buildSetupBundle } = await import('../public/studio-zip.js');
    const bytes = new Uint8Array(buildSetupBundle({ siteName: snap.siteName, workersUrl: snap.workersUrl, harborSnapshot: snap }));
    if (bridge) await bridge.saveFile(`Webseidon-Setup-${snap.siteName}.zip`, bytes);
    else triggerDownload(`Webseidon-Setup-${snap.siteName}.zip`, bytes, 'application/zip');
  });

  refresh();

  const onboardingReady = import('../public/onboarding.js')
    .then((m) => (onboarding = m.mountOnboardingUi({ initialClient: state.client })))
    .catch(() => null);

  const tauriCore = (globalThis as { __TAURI__?: { core?: { invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> } } }).__TAURI__?.core;
  if (tauriCore) {
    void Promise.all([import('../public/desktop-bridge.js'), onboardingReady])
      .then(([m, ob]) => m.initDesktopBridge({ tauri: tauriCore, state, refresh, onboarding: ob }))
      .then((h) => { bridge = h; persistReady = true; })
      .catch((err) => { console.warn('Desktop bridge init failed:', err); });
  }

  const loadGlbBuffer = async (buf: ArrayBuffer, name: string, info: ReturnType<typeof parseGlbHeader>) => {
    const out = el<HTMLElement>('glbStatus');
    glRenderer?.dispose();
    if (!canvas) return;
    try {
      const { createGlbRenderer } = await import('../public/glb-viewer.js');
      glRenderer = await createGlbRenderer(canvas, buf);
      if (out) out.textContent = `${name}: ${info.tris} triangles, ${(info.bytes / 1024).toFixed(0)} KB`;
    } catch {
      glRenderer = null;
      if (out) out.textContent = `${name}: WebGL unavailable; showing 2D Trident fallback`;
    }
    draw();
  };

  el<HTMLInputElement>('glbInput')?.addEventListener('change', async (ev) => {
    const target = ev.currentTarget as HTMLInputElement;
    const f = target.files?.[0];
    const out = el<HTMLElement>('glbStatus');
    if (!f) return;
    try {
      const buf = await f.arrayBuffer();
      await loadGlbBuffer(buf, f.name, parseGlbHeader(buf));
    } catch (err) {
      if (out) out.textContent = err instanceof Error ? err.message : 'Could not inspect .glb file';
    }
  });

  let raf = 0;
  const tick = () => {
    if (!state.paused) {
      state.angle += 0.012;
      draw();
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
    }
  };
  motionBtn?.addEventListener('click', () => {
    state.paused = !state.paused;
    try { localStorage.setItem('motion', state.paused ? 'paused' : 'running'); } catch {}
    applyMotionState(state.paused, motionBtn);
    if (!state.paused && !raf) raf = requestAnimationFrame(tick);
  });

  let dragging = false;
  let lx = 0;
  let ly = 0;
  if (canvas) {
    canvas.onpointerdown = (e) => { dragging = true; lx = e.clientX; ly = e.clientY; };
    canvas.onpointermove = (e) => {
      if (!dragging) return;
      state.angle += (e.clientX - lx) * 0.012;
      state.pitch = Math.max(-0.85, Math.min(0.85, state.pitch + (e.clientY - ly) * 0.01));
      lx = e.clientX;
      ly = e.clientY;
      draw();
    };
    canvas.onpointerup = canvas.onpointercancel = () => { dragging = false; };
  }

  fetch('/assets/webseidon.glb')
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('GLB fetch failed'))))
    .then((buf) => loadGlbBuffer(buf, 'webseidon.glb', parseGlbHeader(buf)))
    .then(() => { if (!state.paused && !raf) raf = requestAnimationFrame(tick); })
    .catch(() => draw());
}
