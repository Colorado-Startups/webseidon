#!/usr/bin/env node
// Enhances Webseidon's built GitHub Pages dist (Quality, Process) with interactive
// 3D Ocean-Trident graphics, animated Webseidon hero loop, and live telemetry filtering,
// while leaving Git Crafter, Compute Crafter, and Codysseus untouched.
//
// Usage:
//   node quality/enhance-pages.mjs [--dist DIR] [--assets DIR] [--run FILE]

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ASSETS = ['webseidon-hero.png', 'webseidon-icon.png', 'webseidon-hero-loop.mp4'];
const MARKER = '<!-- webseidon-fx -->';

export const FX_CSS = `:root{
  color-scheme:dark;
  --c-ground:#001970; --c-surface:#0A2472; --c-surface-2:#0F2C82; --c-rule:#2A3360; --c-border:#836412;
  --c-text:#FFFDF8; --c-text-dim:#9DB8E3; --c-accent:#E8C25A; --c-accent-deep:#836412; --c-on-accent:#001970;
  --c-fire:#E63946; --c-community:#4CC9F0; --c-link:#4CC9F0; --c-focus:#E8C25A;
  --c-stone:#11193D; --c-stone-edge:#2A3360; --c-bronze:#836412; --c-bronze-deep:#5A430B; --c-on-bronze:#FFFDF8;
  --c-pine:#52D18C; --c-brass:#E8C25A; --c-danger:#E63946; --c-night:#345C96; --c-on-night:#FFFDF8; --c-on-night-dim:#B9B2A0;
  --c-sky-wash:rgba(76,201,240,.14); --c-copper-wash:rgba(232,194,90,.14); --c-pine-wash:rgba(82,209,140,.14);
}
body{background:radial-gradient(circle at 82% 8%,rgba(76,201,240,.16),transparent 46%),radial-gradient(circle at 12% 16%,rgba(232,194,90,.14),transparent 42%),#001970;color:#FFFDF8}
.tabnav,header.top{background:rgba(9,14,36,.94);backdrop-filter:blur(8px)}
.tabnav a,.levels a{border-radius:10px;transition:transform .14s ease,border-color .14s ease,background .14s ease}
.tabnav a:hover{transform:translateY(-1px)}
details.metric,details.goal,.sb,.oc,.group,.flow,.board{background:var(--c-surface);border-color:#2A3360;transition:border-color .16s ease,box-shadow .16s ease}
details.metric:hover,details.goal:hover,.sb:hover,.oc:hover{border-color:#4CC9F0;box-shadow:0 10px 26px rgba(0,0,0,.38)}
svg rect.fill,svg .meter rect:nth-child(2),.bar-fill{animation:wfxShimmer 3.2s ease-in-out infinite}
@keyframes wfxShimmer{0%,100%{filter:brightness(1)}50%{filter:brightness(1.2) drop-shadow(0 0 6px rgba(76,201,240,.4))}}
.wfx-deck{max-width:1320px;margin:0.75rem auto 0;padding:0 var(--gut,1.25rem);display:grid;gap:12px}
.wfx-grid{display:grid;grid-template-columns:minmax(220px,260px) minmax(260px,1fr) minmax(290px,1.2fr);gap:12px}
.wfx-card{background:linear-gradient(155deg,#0F2C82,#001970);border:1.5px solid #836412;border-radius:14px;padding:12px;box-shadow:0 16px 36px rgba(0,0,0,.45);position:relative;overflow:hidden}
.wfx-card::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,#4CC9F0,#E8C25A,#52D18C)}
.wfx-hero{perspective:900px;display:grid;gap:8px;align-content:start}
.wfx-frame{border-radius:11px;overflow:hidden;border:1.5px solid #E8C25A;aspect-ratio:4/3.1;background:#0A2472;position:relative;transform-style:preserve-3d;transition:transform .16s ease-out}
.wfx-frame video,.wfx-frame img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block}
.wfx-badges{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.wfx-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:1px solid #2A3360;background:#0F2C82;color:#FFFDF8;font-size:11px;font-weight:700;text-decoration:none}
.wfx-pill.gold{border-color:#E8C25A;color:#E8C25A}
.wfx-pill.cyan{background:#345C96;border-color:#4CC9F0;color:#FFFDF8}
.wfx-states{display:flex;flex-wrap:wrap;gap:5px}
.wfx-btn{cursor:pointer;border:1px solid #2A3360;background:#0F2C82;color:#FFFDF8;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;transition:border-color .14s,transform .14s,background .14s}
.wfx-btn:hover{border-color:#4CC9F0;transform:translateY(-1px)}
.wfx-btn.on{background:#345C96;border-color:#E8C25A;color:#FFFDF8}
.wfx-canvas{width:100%;height:198px;border-radius:10px;border:1px solid #2A3360;background:radial-gradient(circle at 50% 45%,#1A234E,#001970);cursor:grab;display:block}
.wfx-canvas:active{cursor:grabbing}
.wfx-bars{display:grid;gap:7px;margin-top:8px;max-height:178px;overflow:auto}
.wfx-brow{display:grid;grid-template-columns:118px 1fr 48px;gap:8px;align-items:center;font-size:12px;cursor:pointer;padding:2px 4px;border-radius:6px}
.wfx-brow:hover{background:rgba(76,201,240,.12)}
.wfx-track{height:10px;border-radius:999px;background:#001970;border:1px solid #2A3360;overflow:hidden}
.wfx-fill{height:100%;border-radius:999px;transition:width .4s ease}
.wfx-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:6px}
.wfx-search{background:#001970;color:#FFFDF8;border:1px solid #836412;border-radius:999px;padding:5px 12px;font-size:12px;min-width:190px}
.wfx-search:focus{outline:none;border-color:#4CC9F0}
@media (max-width:960px){.wfx-grid{grid-template-columns:1fr}}
html[data-motion="paused"] *,html[data-motion="paused"] *::before,html[data-motion="paused"] *::after{animation:none!important;transition:none!important}
@media (prefers-reduced-motion:reduce){html:not([data-motion="live"]) *,html:not([data-motion="live"]) *::before,html:not([data-motion="live"]) *::after{animation:none!important;transition:none!important}}
`;

export const FX_JS = `(function(){
  if (document.getElementById("webseidon-deck")) return;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\\"":"&quot;", "'": "&#39;" }[c]));
  let summary = {};
  try {
    const el = document.getElementById("webseidon-public-summary");
    if (el) summary = JSON.parse(el.textContent || "{}");
  } catch {}

  const tabs = [...document.querySelectorAll(".tabnav a")].map((a) => {
    const label = a.querySelector(".nl")?.textContent?.trim() || a.textContent.trim();
    const nums = [...a.querySelectorAll(".pip")].map((p) => {
      const raw = p.textContent.replace(/[^0-9.]/g, "");
      return raw ? Number(raw) : NaN;
    }).filter((n) => !Number.isNaN(n));
    const score = nums.length ? Math.round(nums.reduce((x, y) => x + y, 0) / nums.length) : 0;
    return { href: a.getAttribute("href") || "#", label, score };
  });

  const metricRows = [...document.querySelectorAll("details.metric, details.goal")];
  const stepRows = metricRows.length ? [] : [...document.querySelectorAll("article.panel[data-step], section[data-step]")];
  const rows = metricRows.length ? metricRows : stepRows;
  const rowStatus = (r, cls) => r.classList.contains(cls) || Boolean(r.querySelector("." + cls));
  const counts = {
    meets: rows.filter((r) => rowStatus(r, "s-meets")).length,
    near: rows.filter((r) => rowStatus(r, "s-near")).length,
    misses: rows.filter((r) => rowStatus(r, "s-misses")).length
  };
  const totalMeasured = summary.measured ?? rows.length;
  const scoreBadge = Number.isFinite(summary.master) ? summary.master + " / 100" : (rows.length ? Math.round((counts.meets / Math.max(1, counts.meets + counts.near + counts.misses)) * 100) + "% pass" : "Live");

  const main = document.querySelector("main") || document.body;
  const deck = document.createElement("section");
  deck.id = "webseidon-deck";
  deck.className = "wfx-deck";
  deck.innerHTML = \`
    <div class="wfx-grid">
      <div class="wfx-card wfx-hero">
        <div class="wfx-toolbar">
          <strong style="color:#E8C25A;font-size:13px">🔱 WEBSEIDON FORGE</strong>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" id="wfx-pause" class="wfx-btn" aria-pressed="false">Pause motion</button>
            <span class="wfx-pill cyan">\${esc(scoreBadge)}</span>
          </div>
        </div>
        <div class="wfx-frame" id="wfx-frame">
          <video autoplay loop muted playsinline poster="webseidon-hero.png" aria-label="Animated Webseidon Hero">
            <source src="webseidon-hero-loop.mp4" type="video/mp4">
          </video>
        </div>
        <div class="wfx-badges">
          <a class="wfx-pill gold" href="https://github.com/Colorado-Startups/webseidon">🌊 Repo</a>
          <a class="wfx-pill" href="index.html">📊 Quality</a>
          <a class="wfx-pill" href="process.html">⚙️ Process</a>
          <a class="wfx-pill" href="https://github.com/Colorado-Startups/webseidon/tree/main/game">🎮 3D Game</a>
        </div>
      </div>

      <div class="wfx-card">
        <div class="wfx-toolbar">
          <strong style="color:#E8C25A;font-size:13px">🧭 3D Ocean Trident Rig</strong>
          <div class="wfx-states" id="wfx-states">
            <button type="button" class="wfx-btn on" data-st="trident">Trident</button>
            <button type="button" class="wfx-btn" data-st="quality">Quality ⬆️</button>
            <button type="button" class="wfx-btn" data-st="speed">Speed ⬆️</button>
            <button type="button" class="wfx-btn" data-st="alert">Cost/Gaps</button>
          </div>
        </div>
        <div style="font-size:11px;color:#9DB8E3;margin-bottom:6px">Webseidon Prongs: Site Quality ⬆️ · Start-up Speed ⬆️ · Zero Tracker Bloat ⬇️</div>
        <canvas id="wfx-canvas" class="wfx-canvas" width="460" height="198" aria-label="Interactive 3D Webseidon trident"></canvas>
        <div class="wfx-toolbar" style="margin:6px 0 0;font-size:11px;color:#9DB8E3">
          <span>Drag to rotate · Click prong mode</span>
          <span style="font-variant-numeric:tabular-nums">Meets: \${counts.meets} · Near: \${counts.near} · Misses: \${counts.misses}</span>
        </div>
      </div>

      <div class="wfx-card">
        <div class="wfx-toolbar">
          <strong style="color:#E8C25A;font-size:13px">📈 Interactive Telemetry Explorer (\${totalMeasured} read)</strong>
          <input id="wfx-search" class="wfx-search" type="search" placeholder="Filter metrics or steps..." aria-label="Filter metrics">
        </div>
        <div class="wfx-states" id="wfx-quick">
          <button type="button" class="wfx-btn on" data-f="all">All (\${rows.length})</button>
          <button type="button" class="wfx-btn" data-f="s-misses">🔴 Misses (\${counts.misses})</button>
          <button type="button" class="wfx-btn" data-f="s-near">🟡 Near (\${counts.near})</button>
          <button type="button" class="wfx-btn" data-f="s-meets">🟢 Meets (\${counts.meets})</button>
        </div>
        <div class="wfx-bars" id="wfx-bars"></div>
      </div>
    </div>\`;
  main.prepend(deck);

  const reducedMql = matchMedia("(prefers-reduced-motion: reduce)");
  const isReduced = () => Boolean(reducedMql && reducedMql.matches);
  let storedMotion = null;
  try { storedMotion = localStorage.getItem("wfx-motion"); } catch {}
  let motionPaused = storedMotion === "paused" || (isReduced() && storedMotion !== "live-reduced");
  let rafId = null;
  const heroVideo = deck.querySelector("video");
  const pauseBtn = document.getElementById("wfx-pause");

  const frame = document.getElementById("wfx-frame");
  frame.addEventListener("pointermove", (e) => {
    if (motionPaused) return;
    const r = frame.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    frame.style.transform = \`rotateX(\${((0.5 - ny) * 14).toFixed(1)}deg) rotateY(\${((nx - 0.5) * 16).toFixed(1)}deg)\`;
  });
  frame.addEventListener("pointerleave", () => { frame.style.transform = ""; });

  const barsEl = document.getElementById("wfx-bars");
  const outcomeEls = [...document.querySelectorAll(".oc")].map((o) => ({
    href: "#tab-build",
    label: o.querySelector(".oc-t, strong, h3, h4")?.textContent?.trim() || o.textContent.trim().slice(0, 32),
    score: Number((o.textContent.match(/(\\d+(?:\\.\\d+)?)%/) || [])[1] || 85)
  }));
  const chartItems = tabs.filter((t) => t.href !== "#overview").length ? tabs.filter((t) => t.href !== "#overview") : outcomeEls;
  const topTabs = chartItems.sort((a, b) => a.score - b.score).slice(0, 8);
  if (topTabs.length) {
    barsEl.innerHTML = topTabs.map((t) => {
      const col = t.score >= 90 ? "#52D18C" : t.score >= 70 ? "#E8C25A" : "#E63946";
      return \`<div class="wfx-brow" data-href="\${esc(t.href)}">
        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">\${esc(t.label)}</span>
        <div class="wfx-track"><div class="wfx-fill" style="width:\${Math.max(4, Math.min(100, t.score))}%;background:\${col}"></div></div>
        <strong style="text-align:right;font-variant-numeric:tabular-nums">\${t.score}</strong>
      </div>\`;
    }).join("");
    barsEl.querySelectorAll(".wfx-brow").forEach((row) => {
      row.onclick = () => { if (row.dataset.href && row.dataset.href !== "#tab-build") location.hash = row.dataset.href; };
    });
  } else {
    barsEl.innerHTML = \`<div style="font-size:12px;color:#9DB8E3;padding:8px 0">Process steps and metric rows ready below. Filter by status or search any row live.</div>\`;
  }

  const isProcess = !metricRows.length && stepRows.length > 0;
  let activeClass = "all";
  let query = "";
  function filterRows() {
    const q = query.trim().toLowerCase();
    const filtering = activeClass !== "all" || q.length > 0;
    for (const el of rows) {
      const clsMatch = activeClass === "all" || rowStatus(el, activeClass);
      const txtMatch = !q || el.textContent.toLowerCase().includes(q);
      const ok = clsMatch && txtMatch;
      el.hidden = !ok;
      if (q && ok && el.tagName === "DETAILS") el.open = true;
    }
    if (isProcess) {
      for (const m of document.querySelectorAll("section.map")) {
        const panels = [...m.querySelectorAll("article.panel[data-step], section[data-step]")];
        const mapMatches = new Map(panels.map((p) => [p.dataset.step, !p.hidden]));
        const selectedActor = m.querySelector(".lanefilter button[aria-pressed='true']")?.dataset.actor || "";
        const actorOf = new Map([...m.querySelectorAll(".t-step[data-step]")].map((a) => [a.dataset.step, a.dataset.actor || ""]));
        if (!filtering) {
          m.hidden = false;
          const activeStep = m.querySelector(".t-step[aria-current='step']")?.dataset.step || panels[0]?.dataset.step;
          for (const p of panels) p.hidden = Boolean(activeStep && p.dataset.step !== activeStep);
        } else {
          for (const p of panels) {
            const laneOk = !selectedActor || (actorOf.get(p.dataset.step) || "") === selectedActor;
            p.hidden = !(laneOk && Boolean(mapMatches.get(p.dataset.step)));
          }
          const anyMatch = panels.some((p) => !p.hidden);
          m.hidden = !anyMatch;
        }
        for (const a of m.querySelectorAll(".t-step[data-step]")) {
          const laneOk = !selectedActor || (a.dataset.actor || "") === selectedActor;
          const telOk = !filtering || Boolean(mapMatches.get(a.dataset.step));
          a.classList.toggle("off", !(laneOk && telOk));
        }
        for (const b of m.querySelectorAll(".stepbar button[data-step]")) {
          const laneOk = !selectedActor || (actorOf.get(b.dataset.step) || "") === selectedActor;
          const telOk = !filtering || Boolean(mapMatches.get(b.dataset.step));
          b.hidden = !(laneOk && telOk);
        }
      }
    }
    const views = [...document.querySelectorAll(".view")];
    if (views.length) {
      if (filtering) {
        for (const v of views) {
          const targets = [...v.querySelectorAll(metricRows.length ? "details.metric, details.goal" : "article.panel[data-step], section[data-step]")];
          const hasMatch = targets.some((r) => !r.hidden);
          v.hidden = !hasMatch;
        }
      } else {
        dispatchEvent(new Event("hashchange"));
      }
    }
  }
  if (isProcess) {
    const resync = () => {
      if (activeClass !== "all" || query.trim()) queueMicrotask(() => filterRows());
    };
    document.addEventListener("click", (e) => {
      if (e.target.closest?.(".t-step, .stepbar button, .stepnav button, .lanefilter button, .ptabs a, a[href^='#tab=']")) resync();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") resync();
    });
    const prepo = document.getElementById("prepo");
    if (prepo) prepo.addEventListener("change", resync);
  }
  document.getElementById("wfx-search").addEventListener("input", (e) => {
    query = e.target.value;
    filterRows();
  });
  document.querySelectorAll("#wfx-quick button").forEach((b) => {
    b.onclick = () => {
      activeClass = b.dataset.f;
      document.querySelectorAll("#wfx-quick button").forEach((x) => x.classList.toggle("on", x === b));
      filterRows();
    };
  });

  const STATES = {
    trident: { primary: "#4CC9F0", ring: "rgba(232,194,90,0.45)", spin: 0.014, spark: "#E8C25A" },
    quality: { primary: "#52D18C", ring: "rgba(82,209,140,0.48)", spin: 0.011, spark: "#52D18C" },
    speed: { primary: "#4CC9F0", ring: "rgba(76,201,240,0.52)", spin: 0.026, spark: "#4CC9F0" },
    alert: { primary: "#E63946", ring: "rgba(230,57,70,0.52)", spin: 0.02, spark: "#E63946" }
  };
  let curState = STATES.trident;
  const canvas = document.getElementById("wfx-canvas");
  const ctx = canvas.getContext("2d");
  let rotX = 0.28, rotY = 0.45, drag = false, px = 0, py = 0, sparks = [];
  function pulse(n) {
    for (let i = 0; i < n; i++) {
      sparks.push({ x: canvas.width * 0.5, y: canvas.height * 0.5, vx: (Math.random() - 0.5) * 4.8, vy: (Math.random() - 0.5) * 4.4, r: 1.5 + Math.random() * 2.2, life: 1 });
    }
  }
  if (!motionPaused) pulse(18);
  document.querySelectorAll("#wfx-states button").forEach((b) => {
    b.onclick = () => {
      curState = STATES[b.dataset.st] || STATES.trident;
      document.querySelectorAll("#wfx-states button").forEach((x) => x.classList.toggle("on", x === b));
      if (!motionPaused) pulse(24);
      if (b.dataset.st === "alert") {
        activeClass = "s-misses";
        document.querySelectorAll("#wfx-quick button").forEach((x) => x.classList.toggle("on", x.dataset.f === "s-misses"));
        filterRows();
      }
      if (motionPaused) drawFrame();
    };
  });
  canvas.addEventListener("pointerdown", (e) => { drag = true; px = e.clientX; py = e.clientY; });
  addEventListener("pointerup", () => { drag = false; });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    rotY += (e.clientX - px) * 0.014;
    rotX += (e.clientY - py) * 0.014;
    px = e.clientX; py = e.clientY;
    if (motionPaused) drawFrame();
  });

  // 3D Ocean Trident + Compass prism vertices
  const V = [
    [0, -1.35, 0], [0, 1.35, 0], [-0.82, -0.45, 0], [0.82, -0.45, 0],
    [-0.82, -1.18, 0], [0.82, -1.18, 0], [0, -0.45, 0.72], [0, -0.45, -0.72],
    [-0.45, -0.05, 0], [0.45, -0.05, 0]
  ];
  const E = [
    [0, 1], [2, 3], [2, 4], [3, 5], [2, 8], [3, 9], [8, 9],
    [1, 6], [1, 7], [6, 2], [6, 3], [7, 2], [7, 3]
  ];
  const proj = (v, cx, cy, sc) => {
    const cy1 = Math.cos(rotY), sy1 = Math.sin(rotY), cx1 = Math.cos(rotX), sx1 = Math.sin(rotX);
    const x1 = v[0] * cy1 - v[2] * sy1, z1 = v[0] * sy1 + v[2] * cy1;
    const y2 = v[1] * cx1 - z1 * sx1, z2 = v[1] * sx1 + z1 * cx1;
    const p = 3.2 / (3.2 - z2);
    return [cx + x1 * sc * p, cy + y2 * sc * p, z2];
  };
  function drawFrame() {
    const w = canvas.width, h = canvas.height, cx = w * 0.5, cy = h * 0.5;
    ctx.clearRect(0, 0, w, h);
    sparks = sparks.filter((s) => s.life > 0.04);
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.life -= 0.025;
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = curState.spark;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let ring = 0; ring < 2; ring++) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const p3 = ring === 0 ? [Math.cos(a) * 1.4, Math.sin(a) * 0.32, Math.sin(a) * 1.4] : [Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0];
        const [x, y] = proj(p3, cx, cy, 48);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = curState.ring; ctx.lineWidth = 1.5; ctx.stroke();
    }
    const pts = V.map((v) => proj(v, cx, cy, 52));
    for (const [a, b] of E) {
      ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]);
      ctx.strokeStyle = (pts[a][2] + pts[b][2]) > 0 ? curState.primary : "#836412";
      ctx.lineWidth = 2.2; ctx.stroke();
    }
    for (const [x, y, z] of pts) {
      ctx.beginPath(); ctx.arc(x, y, z > 0 ? 3.8 : 2.2, 0, Math.PI * 2);
      ctx.fillStyle = curState.spark; ctx.fill();
    }
  }
  function frameTick() {
    if (motionPaused) { rafId = null; return; }
    if (!drag) rotY += curState.spin;
    drawFrame();
    rafId = requestAnimationFrame(frameTick);
  }
  function syncMotion(paused) {
    motionPaused = paused;
    document.documentElement.dataset.motion = paused ? "paused" : "live";
    if (pauseBtn) {
      pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
      pauseBtn.textContent = paused ? "Resume motion" : "Pause motion";
    }
    if (paused) {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      if (heroVideo) heroVideo.pause();
      frame.style.transform = "";
      drawFrame();
    } else {
      if (heroVideo && typeof heroVideo.play === "function") heroVideo.play().catch(() => {});
      if (rafId === null) rafId = requestAnimationFrame(frameTick);
    }
  }
  if (pauseBtn) {
    pauseBtn.addEventListener("click", () => {
      const next = !motionPaused;
      const nextStore = next ? "paused" : (isReduced() ? "live-reduced" : "live");
      try { localStorage.setItem("wfx-motion", nextStore); } catch {}
      syncMotion(next);
    });
  }
  syncMotion(motionPaused);
})();
`;

/** Read measured count, total count, and rounded master score from a quality run JSON file. */
export function readPublicSummary(runPath) {
  if (!runPath || !existsSync(runPath)) return {};
  try {
    const run = JSON.parse(readFileSync(runPath, 'utf8'));
    const metrics = Object.values(run.metrics ?? {});
    const measured = metrics.filter((m) => typeof m?.value === 'number').length;
    return {
      measured,
      total: metrics.length,
      ...(Number.isFinite(run.score) ? { master: Math.round(run.score) } : {}),
    };
  } catch {
    return {};
  }
}

/** Idempotently inject Webseidon's stylesheet, icon, summary JSON, and defer script into HTML. */
export function injectHtml(html, summary = {}) {
  const clean = html.replace(/<!-- webseidon-fx -->[\s\S]*?<!-- \/webseidon-fx -->/g, '');
  const snippet = `${MARKER}<link rel="icon" href="webseidon-icon.png" type="image/png"><link rel="stylesheet" href="webseidon-fx.css"><script id="webseidon-public-summary" type="application/json">${JSON.stringify(summary)}</script><script defer src="webseidon-fx.js"></script><!-- /webseidon-fx -->`;
  if (clean.includes('</head>')) return clean.replace('</head>', `${snippet}\n</head>`);
  return `${snippet}\n${clean}`;
}

/** Enhance every HTML page in a built Pages dist directory with 3D visuals and media assets. */
export function enhancePages({ dist = 'quality/dist', assets = 'docs', runFile = null } = {}) {
  const distDir = resolve(dist);
  const assetsDir = resolve(assets);
  if (!existsSync(distDir)) throw new Error(`dist directory not found: ${dist}`);
  mkdirSync(distDir, { recursive: true });
  writeFileSync(join(distDir, 'webseidon-fx.css'), FX_CSS);
  writeFileSync(join(distDir, 'webseidon-fx.js'), FX_JS);
  for (const name of ASSETS) {
    const src = join(assetsDir, name);
    if (existsSync(src)) copyFileSync(src, join(distDir, name));
  }
  const summary = readPublicSummary(runFile ? resolve(runFile) : null);
  let updated = 0;
  for (const file of readdirSync(distDir).filter((f) => f.endsWith('.html')).sort()) {
    const p = join(distDir, file);
    writeFileSync(p, injectHtml(readFileSync(p, 'utf8'), summary));
    updated += 1;
  }
  return { updated };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const arg = (k, d) => {
    const i = args.indexOf(k);
    return i >= 0 && args[i + 1] ? args[i + 1] : d;
  };
  const out = enhancePages({
    dist: arg('--dist', 'quality/dist'),
    assets: arg('--assets', 'docs'),
    runFile: arg('--run', null),
  });
  console.log(`enhance-pages: updated ${out.updated} HTML page(s) in ${arg('--dist', 'quality/dist')}`);
}
