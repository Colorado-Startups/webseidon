import {
  ADVENTURES,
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
} from './quests.js';

const MODES = [
  { id: 'trident', label: 'Trident Core' },
  { id: 'voyage', label: '5-Node Voyage' },
  { id: 'bosses', label: 'Boss Audits' },
  { id: 'mcp', label: 'Remote /mcp' },
];

const POINTS = [
  [0, -1.4, 0], [0, 1.3, 0], [-0.8, -0.5, 0], [0.8, -0.5, 0],
  [-0.8, -1.25, 0], [0.8, -1.25, 0], [0, 0.25, 0.85], [0, 0.25, -0.85],
];

const EDGES = [
  [0, 1], [2, 3], [2, 4], [3, 5], [1, 6], [1, 7], [6, 3], [7, 2], [6, 2], [7, 3],
];

function readJsonChunk(buffer, view) {
  if (buffer.byteLength < 20) throw new Error('File too small for glTF binary');
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Not a valid .glb binary');
  if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error('Missing glTF JSON chunk');
  const jsonLen = view.getUint32(12, true);
  if (jsonLen > buffer.byteLength - 20) throw new Error('Corrupt glTF JSON chunk length');
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
}

function sumTriangles(gltf) {
  const acc = gltf.accessors ?? [];
  let tris = 0;
  for (const m of gltf.meshes ?? []) {
    for (const p of m.primitives ?? []) {
      const count = p.indices === undefined ? 0 : acc[p.indices]?.count;
      if (Number.isFinite(count) && count > 0) tris += Math.floor(count / 3);
    }
  }
  return tris;
}

export function parseGlbHeader(buffer) {
  const view = new DataView(buffer);
  const gltf = readJsonChunk(buffer, view);
  return { version: view.getUint32(4, true), bytes: buffer.byteLength, meshes: (gltf.meshes ?? []).length, tris: sumTriangles(gltf) };
}

function projectPoint(pt, angle, w, h) {
  const [x, y, z] = pt;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const scale = 74 / (3.1 - (x * sa + z * ca) * 0.45);
  return [w / 2 + (x * ca - z * sa) * scale, h / 2 + y * scale];
}

export function renderStageFrame(ctx, angle) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#005de0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2 + 54, 108, 22, 0, 0, Math.PI * 2);
  ctx.stroke();

  const pts = POINTS.map((p) => projectPoint(p, angle, w, h));
  ctx.strokeStyle = '#001970';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (const [a, b] of EDGES) {
    ctx.moveTo(pts[a][0], pts[a][1]);
    ctx.lineTo(pts[b][0], pts[b][1]);
  }
  ctx.stroke();
}

function renderMeters(boxId, rows, maxVal) {
  const box = document.getElementById(boxId);
  if (!box) return;
  box.replaceChildren();
  for (const r of rows) {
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
    box.appendChild(card);
  }
}

function syncUi(state) {
  const ev = evaluateHarbor(state);
  document.getElementById('xpBadge').textContent = `${ev.tier.label} · ${ev.xp} / ${ev.maxXp} XP (${ev.voyagePct}%)`;
  document.getElementById('flameBadge').textContent = `Flame: ${ev.flame.weeklyStreak} wk`;
  const expressBtn = document.getElementById('expressToggle');
  expressBtn.textContent = ev.state.expressMode ? 'Express Mode: On' : 'Express Mode: Off';
  expressBtn.setAttribute('aria-pressed', String(ev.state.expressMode));
  expressBtn.classList.toggle('active', ev.state.expressMode);

  const vBar = document.getElementById('voyageBar');
  const doneSet = new Set(ev.state.completedNodes);
  vBar.replaceChildren(...VOYAGE_NODES.map((n) => {
    const pill = document.createElement('div');
    pill.className = `voyage-pill${doneSet.has(n.id) ? ' done' : ''}`;
    pill.textContent = `${n.order}. ${n.title}`;
    return pill;
  }));

  document.querySelectorAll('#modeButtons [data-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });
  document.querySelectorAll('#voyageList [data-node]').forEach((b) => {
    const on = doneSet.has(b.dataset.node);
    b.classList.toggle('active', on);
    const n = VOYAGE_NODES.find((x) => x.id === b.dataset.node);
    b.querySelector('[data-role="title"]').textContent = `${on ? '[Complete]' : '[Pending]'} ${n.order}. ${n.title}`;
  });
  const advList = document.getElementById('adventureList');
  if (advList) {
    const unlocked = doneSet.has('node-adventures');
    advList.hidden = !unlocked;
    const stepSet = new Set(ev.state.completedAdventureSteps);
    advList.querySelectorAll('[data-adv-step]').forEach((b) => {
      const on = stepSet.has(b.dataset.advStep);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  const bossSet = new Set(ev.state.clearedBosses);
  document.querySelectorAll('#questList [data-q]').forEach((b) => {
    const q = BOSS_AUDITS.find((x) => x.id === b.dataset.q);
    const on = bossSet.has(q.id);
    b.classList.toggle('active', on);
    b.querySelector('[data-role="title"]').textContent = `${on ? '[Shield Lit]' : '[Boss Guarding]'} ${q.monster}`;
  });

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
  document.getElementById('blueprintOut').textContent = JSON.stringify({ voyagePct: ev.voyagePct, tier: ev.tier.label, hullShields: ev.hullShields, mcp: ev.mcp, snapshot: exportHarborSnapshot(state) }, null, 2);
}

function wireControls(state, refresh) {
  const modeBox = document.getElementById('modeButtons');
  for (const m of MODES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mode = m.id;
    b.className = 'btn';
    b.textContent = m.label;
    b.onclick = () => { state.mode = m.id; state.angle += 0.45; refresh(); };
    modeBox.appendChild(b);
  }
  const vList = document.getElementById('voyageList');
  for (const n of VOYAGE_NODES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.node = n.id;
    b.className = 'quest-btn';
    b.innerHTML = '<div class="quest-title"><span data-role="title"></span><span>+20%</span></div><div class="muted"></div>';
    b.querySelector('.muted').textContent = n.summary;
    b.onclick = () => { state.completedNodes = toggleVoyageNode(state.completedNodes, n.id); syncUi(state); };
    vList.appendChild(b);
  }
  const advList = document.getElementById('adventureList');
  if (advList) {
    for (const adv of ADVENTURES) {
      for (const st of adv.steps) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.advStep = st.id;
        b.className = 'quest-btn';
        b.innerHTML = '<div class="quest-title"><span></span><span></span></div><div class="muted"></div>';
        b.querySelector('.quest-title span').textContent = `${adv.order}. ${adv.title}: ${st.label}`;
        b.querySelectorAll('.quest-title span')[1].textContent = st.outputFile;
        b.querySelector('.muted').textContent = adv.summary;
        b.onclick = () => { state.completedAdventureSteps = toggleAdventureStep(state.completedAdventureSteps, st.id); syncUi(state); };
        advList.appendChild(b);
      }
    }
  }
  const qList = document.getElementById('questList');
  for (const q of BOSS_AUDITS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.q = q.id;
    b.className = 'quest-btn';
    b.innerHTML = '<div class="quest-title"><span data-role="title"></span><span class="badge"></span></div><div class="muted"></div>';
    b.querySelector('.badge').textContent = `${q.shield} +${q.xp} XP`;
    b.querySelector('.muted').textContent = q.summary;
    b.onclick = () => { state.clearedBosses = toggleBossAudit(state.clearedBosses, q.id); syncUi(state); };
    qList.appendChild(b);
  }

  const classSel = document.getElementById('classSelect');
  for (const c of SITE_CLASSES) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = `${c.label}`;
    classSel.appendChild(o);
  }
  classSel.value = state.siteClass;
  classSel.onchange = () => { state.siteClass = classSel.value; syncUi(state); };

  const clientSel = document.getElementById('clientSelect');
  for (const c of DESKTOP_CLIENTS) {
    const o = document.createElement('option');
    o.value = c.id;
    o.textContent = c.label;
    clientSel.appendChild(o);
  }
  clientSel.value = state.client;
  clientSel.onchange = () => { state.client = clientSel.value; syncUi(state); };

  document.getElementById('expressToggle').onclick = () => { state.expressMode = !state.expressMode; syncUi(state); };
  document.getElementById('themeToggle').onclick = () => {
    const next = document.documentElement.dataset.theme === 'contrast' ? 'light' : 'contrast';
    document.documentElement.dataset.theme = next;
  };
  document.getElementById('copyBtn').onclick = () => navigator.clipboard?.writeText(document.getElementById('blueprintOut').textContent);
  document.getElementById('downloadBtn').onclick = () => {
    const blob = new Blob([JSON.stringify(exportHarborSnapshot(state), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'harbor.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
}

function applyMotionState(paused, motionBtn) {
  if (paused) document.documentElement.dataset.motion = 'paused';
  else document.documentElement.removeAttribute('data-motion');
  motionBtn.setAttribute('aria-pressed', String(paused));
  motionBtn.textContent = 'Pause motion';
}

if (typeof document !== 'undefined') {
  let initialPaused = false;
  try {
    const stored = localStorage.getItem('motion');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    initialPaused = stored === 'paused' || (stored === null && reduce);
  } catch {}
  const liveOrigin = typeof location === 'object' && (location.protocol === 'https:' || (location.protocol === 'http:' && (location.hostname === '127.0.0.1' || location.hostname === 'localhost')))
    ? location.origin
    : DEFAULT_HARBOR_STATE.workersUrl;
  const state = { ...DEFAULT_HARBOR_STATE, workersUrl: liveOrigin, mode: 'trident', angle: 0.4, pitch: -0.14, paused: initialPaused };
  const canvas = document.getElementById('stageCanvas');
  const canvas2d = document.getElementById('stage2dCanvas');
  const motionBtn = document.getElementById('motionToggle');
  let glRenderer = null;

  applyMotionState(state.paused, motionBtn);

  const draw = () => {
    if (glRenderer) {
      canvas.hidden = false;
      if (canvas2d) canvas2d.hidden = true;
      glRenderer.render(state.angle, state.pitch);
    } else if (canvas2d) {
      canvas.hidden = true;
      canvas2d.hidden = false;
      renderStageFrame(canvas2d.getContext('2d'), state.angle);
    }
  };
  wireControls(state, () => { syncUi(state); draw(); });
  syncUi(state);

  const loadGlbBuffer = async (buf, name, info) => {
    const out = document.getElementById('glbStatus');
    glRenderer?.dispose();
    try {
      const { createGlbRenderer } = await import('./glb-viewer.js');
      glRenderer = await createGlbRenderer(canvas, buf);
      out.textContent = `${name}: ${info.tris} triangles, ${(info.bytes / 1024).toFixed(0)} KB`;
    } catch {
      glRenderer = null;
      out.textContent = `${name}: WebGL unavailable; showing 2D Trident fallback`;
    }
    draw();
  };

  document.getElementById('glbInput').onchange = async (ev) => {
    const f = ev.target.files?.[0];
    const out = document.getElementById('glbStatus');
    if (!f) return;
    try {
      const buf = await f.arrayBuffer();
      const info = parseGlbHeader(buf);
      await loadGlbBuffer(buf, f.name, info);
    } catch (err) {
      out.textContent = err?.message || 'Could not inspect .glb file';
    }
  };

  let raf = 0;
  const tick = () => { if (!state.paused) { state.angle += 0.012; draw(); raf = requestAnimationFrame(tick); } else raf = 0; };
  motionBtn.onclick = () => {
    state.paused = !state.paused;
    try { localStorage.setItem('motion', state.paused ? 'paused' : 'running'); } catch {}
    applyMotionState(state.paused, motionBtn);
    if (!state.paused && !raf) raf = requestAnimationFrame(tick);
  };

  let dragging = false;
  let lx = 0;
  let ly = 0;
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

  fetch('/assets/webseidon.glb')
    .then((r) => r.ok ? r.arrayBuffer() : Promise.reject(new Error('GLB fetch failed')))
    .then((buf) => loadGlbBuffer(buf, 'webseidon.glb', parseGlbHeader(buf)))
    .then(() => { if (!state.paused && !raf) raf = requestAnimationFrame(tick); })
    .catch(() => draw());
}
