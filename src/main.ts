/**
 * Pixelated — mobile-first sandbox god sim
 */

import './style.css';
import { TICK_DT, T, type Tool, type Terrain, type World } from './game/types';
import {
  createWorld, paint, lightning, fertility, blight, quake,
  plantKingdom, pickAt, inspect, saveWorld, loadWorld, log,
} from './game/world';
import { tick } from './game/sim';
import { sparkWar, forceTruce, inspire, fear } from './game/combat';
import { drawWorld, drawMinimap } from './game/render';

// ── SVG icons (no emoji) ──────────────────────────────────────────
const ICONS: Record<string, string> = {
  pan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 12h8M12 8v8"/><circle cx="12" cy="12" r="9"/></svg>`,
  inspect: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6"/><path d="M15 15l5 5"/></svg>`,
  paint: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 18h6l10-10a2 2 0 00-3-3L7 15v3z"/><path d="M13 6l3 3"/></svg>`,
  sow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3c-2 4-6 6-6 10a6 6 0 0012 0c0-4-4-6-6-10z"/><path d="M12 13v8"/></svg>`,
  seed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 20h14"/><path d="M7 20V10l5-6 5 6v10"/><path d="M10 20v-4h4v4"/></svg>`,
  lightning: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 10-14h-6l0-6z"/></svg>`,
  fertility: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22c4-4 6-7 6-11a6 6 0 10-12 0c0 4 2 7 6 11z"/><circle cx="12" cy="11" r="2"/></svg>`,
  blight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 8l8 8M16 8l-8 8"/></svg>`,
  fire: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3c0 4-4 5-4 10a4 4 0 008 0c0-3-2-4-2-7 0-1.5-1-2.5-2-3z"/></svg>`,
  rain: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 18l-1.5 3M12 18l-1.5 3M16 18l-1.5 3"/><path d="M5 14a6 6 0 1110.5-4 4 4 0 11.5 8H5z"/></svg>`,
  quake: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h3l2-5 3 10 2-6 2 3h6"/></svg>`,
  inspire: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4"/></svg>`,
  fear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 10h.01M15 10h.01"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 18L18 6M8 6h4v4M16 14h4v4"/></svg>`,
  truce: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v16M8 8c2 2 2 6 0 8M16 8c-2 2-2 6 0 8"/></svg>`,
  gift: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="10" rx="1"/><path d="M12 10V20M4 14h16M12 10c-2-3-6-3-6 0h12c0-3-4-3-6 0z"/></svg>`,
  laws: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v16M5 8h14M7 8v10M17 8v10M5 18h14"/></svg>`,
  save: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 4h11l3 3v13H5V4z"/><path d="M8 4v5h8V4M8 16h8"/></svg>`,
  load: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h12l4 4v10H4V6z"/><path d="M12 11v6M9 14l3 3 3-3"/></svg>`,
};

// ── DOM ───────────────────────────────────────────────────────────
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <canvas id="game-canvas"></canvas>
  <div id="title-screen">
    <h1>PIXELATED</h1>
    <p>A sandbox god sim. Kingdoms farm, wall, and war on their own.
       You watch from above — paint the land, spark wars, or let the island tell its story.</p>
    <button id="btn-start" type="button">Enter the Island</button>
  </div>
  <div id="hud" style="display:none">
    <div id="kingdoms"></div>
    <div id="top-bar" class="panel">
      <div class="stat"><span>Year</span><strong id="stat-year">1</strong></div>
      <div class="stat"><span>Season</span><strong id="stat-season">spring</strong></div>
      <div class="stat"><span>Folk</span><strong id="stat-pop">0</strong></div>
      <div class="stat"><span>Wolves</span><strong id="stat-wolves">0</strong></div>
      <div id="speed-controls">
        <button type="button" data-speed="0">II</button>
        <button type="button" data-speed="1" class="active">1x</button>
        <button type="button" data-speed="3">3x</button>
        <button type="button" data-speed="10">10x</button>
      </div>
    </div>
    <div id="help" class="panel">
      <button type="button" class="close-btn" id="help-close" aria-label="Close">x</button>
      Pinch to zoom · Drag to pan<br>
      Tools along the bottom
    </div>
    <div id="tools" class="panel"></div>
    <div id="paint-strip" class="panel"></div>
    <div id="laws-panel" class="panel">
      <strong>World Laws</strong>
      <label><input type="checkbox" data-law="hunger" checked> Hunger</label>
      <label><input type="checkbox" data-law="aging" checked> Aging</label>
      <label><input type="checkbox" data-law="beasts" checked> Beasts</label>
      <label><input type="checkbox" data-law="sieges" checked> Sieges</label>
      <label><input type="checkbox" data-law="seasons" checked> Seasons</label>
    </div>
    <div id="chronicle" class="panel"></div>
    <div id="inspector" class="panel">
      <button type="button" class="close-btn" id="inspect-close" aria-label="Close">x</button>
      <div class="label">Inspector</div>
      <div id="inspect-body">Select something.</div>
    </div>
  </div>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const ctx = canvas.getContext('2d')!;
const titleScreen = document.querySelector<HTMLDivElement>('#title-screen')!;
const hud = document.querySelector<HTMLDivElement>('#hud')!;
const toolsEl = document.querySelector<HTMLDivElement>('#tools')!;
const kingdomsEl = document.querySelector<HTMLDivElement>('#kingdoms')!;
const chronicleEl = document.querySelector<HTMLDivElement>('#chronicle')!;
const inspectEl = document.querySelector<HTMLDivElement>('#inspector')!;
const inspectBody = document.querySelector<HTMLDivElement>('#inspect-body')!;
const paintStrip = document.querySelector<HTMLDivElement>('#paint-strip')!;
const lawsPanel = document.querySelector<HTMLDivElement>('#laws-panel')!;
const helpEl = document.querySelector<HTMLDivElement>('#help')!;

document.getElementById('help-close')!.addEventListener('click', () => {
  helpEl.classList.add('hidden');
});
document.getElementById('inspect-close')!.addEventListener('click', () => {
  inspectEl.classList.remove('visible');
  world.selected = { type: null, id: 0 };
});

// ── Tools ─────────────────────────────────────────────────────────
const TOOLS: { id: Tool | 'laws' | 'save' | 'load'; tip: string }[] = [
  { id: 'pan', tip: 'Pan' },
  { id: 'inspect', tip: 'Inspect' },
  { id: 'paint', tip: 'Paint' },
  { id: 'sow', tip: 'Sow farm' },
  { id: 'seed', tip: 'Plant kingdom' },
  { id: 'lightning', tip: 'Lightning' },
  { id: 'fertility', tip: 'Fertility' },
  { id: 'blight', tip: 'Blight' },
  { id: 'fire', tip: 'Fire' },
  { id: 'rain', tip: 'Rain' },
  { id: 'quake', tip: 'Quake' },
  { id: 'inspire', tip: 'Inspire' },
  { id: 'fear', tip: 'Fear' },
  { id: 'spark', tip: 'Spark war' },
  { id: 'truce', tip: 'Truce' },
  { id: 'gift', tip: 'Gift' },
  { id: 'laws', tip: 'Laws' },
  { id: 'save', tip: 'Save' },
  { id: 'load', tip: 'Load' },
];

const TERRAINS: { t: Terrain; color: string; tip: string }[] = [
  { t: T.WATER, color: '#1a3a5c', tip: 'Water' },
  { t: T.SAND, color: '#c2a36b', tip: 'Sand' },
  { t: T.GRASS, color: '#3d6b3a', tip: 'Grass' },
  { t: T.FOREST, color: '#2a4a28', tip: 'Forest' },
  { t: T.ROCK, color: '#6a6a6a', tip: 'Rock' },
];

for (const tool of TOOLS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tool-btn' + (tool.id === 'pan' ? ' active' : '');
  btn.title = tool.tip;
  btn.dataset.tool = tool.id;
  btn.innerHTML = ICONS[tool.id] ?? '';
  btn.addEventListener('click', () => onTool(tool.id));
  toolsEl.appendChild(btn);
}

for (const tr of TERRAINS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'terrain-btn' + (tr.t === T.GRASS ? ' active' : '');
  btn.style.background = tr.color;
  btn.title = tr.tip;
  btn.addEventListener('click', () => {
    world.paintTerrain = tr.t;
    paintStrip.querySelectorAll('.terrain-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
  paintStrip.appendChild(btn);
}

function setTool(tool: Tool): void {
  world.tool = tool;
  toolsEl.querySelectorAll('.tool-btn').forEach((b) => {
    const id = (b as HTMLElement).dataset.tool;
    b.classList.toggle('active', id === tool);
  });
  paintStrip.classList.toggle('visible', tool === 'paint');
}

function onTool(id: string): void {
  if (id === 'laws') {
    lawsPanel.classList.toggle('open');
    return;
  }
  if (id === 'save') {
    localStorage.setItem('pixelated-save', saveWorld(world));
    log(world, 'World saved.');
    return;
  }
  if (id === 'load') {
    const data = localStorage.getItem('pixelated-save');
    if (!data) return;
    const loaded = loadWorld(data);
    if (loaded) {
      world = loaded;
      log(world, 'World loaded.');
    }
    return;
  }
  lawsPanel.classList.remove('open');
  setTool(id as Tool);
}

// ── World + loop ──────────────────────────────────────────────────
let world: World = createWorld();
let running = false;
let acc = 0;
let last = 0;

document.getElementById('btn-start')!.addEventListener('click', () => {
  titleScreen.classList.add('hidden');
  hud.style.display = 'block';
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
});

document.querySelectorAll('#speed-controls button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const s = Number((btn as HTMLElement).dataset.speed);
    world.speed = s;
    world.paused = s === 0;
    document.querySelectorAll('#speed-controls button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

lawsPanel.querySelectorAll('input[data-law]').forEach((input) => {
  input.addEventListener('change', () => {
    const law = (input as HTMLInputElement).dataset.law as keyof typeof world.laws;
    world.laws[law] = (input as HTMLInputElement).checked;
  });
});

// ── Resize ────────────────────────────────────────────────────────
function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function screenToWorld(sx: number, sy: number): { x: number; y: number } {
  const cam = world.camera;
  const zoom = cam.zoom;
  return {
    x: cam.x + (sx - window.innerWidth / 2) / (zoom * 16),
    y: cam.y + (sy - window.innerHeight / 2) / (zoom * 16),
  };
}

// ── Touch / pointer: pan + pinch-zoom ─────────────────────────────
let dragging = false;
let painting = false;
let lastMx = 0;
let lastMy = 0;

// Pinch state
let pinching = false;
let pinchStartDist = 0;
let pinchStartZoom = 1;
let pinchMidX = 0;
let pinchMidY = 0;

function touchDist(a: Touch, b: Touch): number {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
}

canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length === 2) {
    e.preventDefault();
    pinching = true;
    dragging = false;
    painting = false;
    pinchStartDist = touchDist(e.touches[0], e.touches[1]);
    pinchStartZoom = world.camera.zoom;
    pinchMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    pinchMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  if (pinching && e.touches.length === 2) {
    e.preventDefault();
    const dist = touchDist(e.touches[0], e.touches[1]);
    const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    const { x: wx, y: wy } = screenToWorld(pinchMidX, pinchMidY);
    const factor = dist / Math.max(1, pinchStartDist);
    const newZoom = Math.max(0.35, Math.min(3.5, pinchStartZoom * factor));
    world.camera.x = wx - (wx - world.camera.x) * (world.camera.zoom / newZoom);
    world.camera.y = wy - (wy - world.camera.y) * (world.camera.zoom / newZoom);
    world.camera.zoom = newZoom;
    // pan with midpoint drift
    world.camera.x -= (midX - pinchMidX) / (newZoom * 16);
    world.camera.y -= (midY - pinchMidY) / (newZoom * 16);
    pinchMidX = midX;
    pinchMidY = midY;
  }
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
  if (e.touches.length < 2) pinching = false;
});
canvas.addEventListener('touchcancel', () => { pinching = false; });

canvas.addEventListener('pointerdown', (e) => {
  if (pinching) return;
  canvas.setPointerCapture(e.pointerId);
  lastMx = e.clientX;
  lastMy = e.clientY;
  const { x, y } = screenToWorld(e.clientX, e.clientY);
  const tx = x | 0;
  const ty = y | 0;

  if (world.tool === 'pan' || e.button === 1 || e.button === 2) {
    dragging = true;
    return;
  }

  if (world.tool === 'inspect') {
    world.selected = pickAt(world, x, y);
    return;
  }

  if (world.tool === 'paint') {
    painting = true;
    paint(world, tx, ty, world.paintTerrain);
    return;
  }
  if (world.tool === 'sow') { paint(world, tx, ty, T.FARM); return; }
  if (world.tool === 'seed') { plantKingdom(world); return; }
  if (world.tool === 'lightning') { lightning(world, x, y); return; }
  if (world.tool === 'fertility') { fertility(world, x, y); return; }
  if (world.tool === 'blight') { blight(world, x, y); return; }
  if (world.tool === 'fire') {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = tx + dx, ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= 96 || ny >= 96) continue;
        const i = ny * 96 + nx;
        if (world.terrain[i] === T.FOREST) {
          world.terrain[i] = T.GRASS;
          world.woodLeft[i] = 0;
        }
      }
    }
    world.flash = 0.15;
    log(world, 'Fire races through the trees.');
    return;
  }
  if (world.tool === 'rain') {
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const nx = tx + dx, ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= 96 || ny >= 96) continue;
        const i = ny * 96 + nx;
        if (world.terrain[i] === T.SAND) world.terrain[i] = T.GRASS;
      }
    }
    log(world, 'Rain softens the earth.');
    return;
  }
  if (world.tool === 'quake') { quake(world, x, y); return; }
  if (world.tool === 'inspire' || world.tool === 'fear' || world.tool === 'gift') {
    let best = world.kingdoms[0];
    let bestD = Infinity;
    for (const k of world.kingdoms) {
      const d = Math.hypot(k.keepX - x, k.keepY - y);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (!best) return;
    if (world.tool === 'inspire') inspire(world, best.id);
    else if (world.tool === 'fear') fear(world, best.id);
    else {
      best.wood += 20; best.stone += 12; best.food += 25;
      log(world, `The gods gift supplies to ${best.name}.`, best.id);
    }
    return;
  }
  if (world.tool === 'spark' && world.kingdoms.length >= 2) {
    sparkWar(world, world.kingdoms[0].id, world.kingdoms[1].id);
    return;
  }
  if (world.tool === 'truce') { forceTruce(world); return; }
});

canvas.addEventListener('pointermove', (e) => {
  if (pinching) return;
  if (dragging) {
    const dx = e.clientX - lastMx;
    const dy = e.clientY - lastMy;
    world.camera.x -= dx / (world.camera.zoom * 16);
    world.camera.y -= dy / (world.camera.zoom * 16);
    lastMx = e.clientX;
    lastMy = e.clientY;
    return;
  }
  if (painting && world.tool === 'paint') {
    const { x, y } = screenToWorld(e.clientX, e.clientY);
    paint(world, x | 0, y | 0, world.paintTerrain);
  }
});

canvas.addEventListener('pointerup', () => { dragging = false; painting = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; painting = false; });

// Wheel zoom still handy in mobile browser desktop-mode
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const { x, y } = screenToWorld(e.clientX, e.clientY);
  const factor = e.deltaY > 0 ? 0.9 : 1.1;
  const newZoom = Math.max(0.35, Math.min(3.5, world.camera.zoom * factor));
  world.camera.x = x - (x - world.camera.x) * (world.camera.zoom / newZoom);
  world.camera.y = y - (y - world.camera.y) * (world.camera.zoom / newZoom);
  world.camera.zoom = newZoom;
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ── Frame ─────────────────────────────────────────────────────────
function frame(now: number): void {
  if (!running) return;
  const realDt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (!world.paused && world.speed > 0) {
    acc += realDt * world.speed;
    while (acc >= TICK_DT) {
      tick(world, TICK_DT);
      acc -= TICK_DT;
    }
  }

  if (world.shake > 0) world.shake = Math.max(0, world.shake - realDt);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - realDt);

  drawWorld(ctx, world, window.innerWidth, window.innerHeight);
  drawMinimap(ctx, world, window.innerWidth - 118, window.innerHeight - 200, 100);
  updateHud();
  requestAnimationFrame(frame);
}

function updateHud(): void {
  const yearEl = document.getElementById('stat-year');
  const seasonEl = document.getElementById('stat-season');
  const popEl = document.getElementById('stat-pop');
  const wolvesEl = document.getElementById('stat-wolves');
  if (yearEl) yearEl.textContent = String(world.year);
  if (seasonEl) seasonEl.textContent = world.season;
  if (popEl) popEl.textContent = String(world.people.filter((p) => p.hp > 0).length);
  if (wolvesEl) wolvesEl.textContent = String(world.wolves.length);

  kingdomsEl.innerHTML = world.kingdoms.map((k) => `
    <div class="kingdom-chip ${world.selected.type === 'kingdom' && world.selected.id === k.id ? 'selected' : ''}" data-kid="${k.id}">
      <div class="swatch" style="background:${k.color}"></div>
      <div class="meta">
        <div class="name">${k.name}</div>
        <div class="sub">pop ${k.pop} · ${k.intent}${k.warTarget ? ' war' : ''}</div>
      </div>
    </div>
  `).join('');
  kingdomsEl.querySelectorAll('.kingdom-chip').forEach((el) => {
    el.addEventListener('click', () => {
      const kid = Number((el as HTMLElement).dataset.kid);
      world.selected = { type: 'kingdom', id: kid };
      const k = world.kingdoms.find((kk) => kk.id === kid);
      if (k) {
        world.camera.x = k.keepX + 1;
        world.camera.y = k.keepY + 1;
      }
    });
  });

  chronicleEl.innerHTML = world.chronicle.slice(0, 8).map((e) =>
    `<div class="entry"><strong>Y${e.year}</strong> ${e.text}</div>`
  ).join('');

  const text = inspect(world);
  if (text && world.selected.type) {
    inspectBody.textContent = text;
    inspectEl.classList.add('visible');
  } else if (!world.selected.type) {
    inspectEl.classList.remove('visible');
  }
}

(window as unknown as { __pixelated: () => World }).__pixelated = () => world;
