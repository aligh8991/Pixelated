/**
 * Pixelated — mobile-first god sim (WorldBox-like tools & icons)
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

/** Filled WorldBox-like icons (high contrast pictorial) */
const ICONS: Record<string, string> = {
  pan: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#4a90d9"/><circle cx="12" cy="12" r="3" fill="#fff"/><path d="M12 5v2M12 17v2M5 12h2M17 12h2" stroke="#fff" stroke-width="2"/></svg>`,
  inspect: `<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6" fill="#e8e0d0" stroke="#5a4a3a" stroke-width="2"/><rect x="15" y="15" width="3" height="7" rx="1.5" transform="rotate(-45 16 16)" fill="#5a4a3a"/></svg>`,
  paint: `<svg viewBox="0 0 24 24"><path d="M5 18h5l9-9-4-4-10 10v3z" fill="#6bcf6b"/><circle cx="16" cy="8" r="2.5" fill="#ff6b6b"/><path d="M5 18l3-1" stroke="#4a9a4a" stroke-width="2"/></svg>`,
  sow: `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="7" ry="3" fill="#7a5a28"/><path d="M12 4c-1.5 3-5 5-5 9a5 5 0 0010 0c0-4-3.5-6-5-9z" fill="#5dce5a"/><path d="M12 10c0 2-1 3-1 5" stroke="#2a8a2a" stroke-width="1.5" fill="none"/></svg>`,
  seed: `<svg viewBox="0 0 24 24"><path d="M6 20h12v-1H6z" fill="#6a5a45"/><path d="M7 19V11l5-7 5 7v8" fill="#c4b08a"/><path d="M10 19v-4h4v4" fill="#5a4a35"/><rect x="11" y="8" width="2" height="2" fill="#6bcfff"/></svg>`,
  lightning: `<svg viewBox="0 0 24 24"><path d="M13 2L6 13h5l-2 9 11-14h-6l-1-6z" fill="#ffe14a"/><path d="M13 2L6 13h5" fill="none" stroke="#e0a020" stroke-width="1"/></svg>`,
  fertility: `<svg viewBox="0 0 24 24"><path d="M12 21c4-4 7-7 7-12a7 7 0 10-14 0c0 5 3 8 7 12z" fill="#4ecf70"/><circle cx="12" cy="10" r="2.5" fill="#b8f0c0"/></svg>`,
  blight: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#6a3a6a"/><path d="M8 8l8 8M16 8l-8 8" stroke="#e060e0" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  fire: `<svg viewBox="0 0 24 24"><path d="M12 3c0 3-3 5-4 9a5 5 0 109.5-2c0-3-2-4-2-7-1-1.5-2-2-3.5-0z" fill="#ff6a2a"/><path d="M12 11c0 1.5-1 2.5-1 4a2.5 2.5 0 005 0c0-1.5-1-2-1-3.5" fill="#ffd24a"/></svg>`,
  rain: `<svg viewBox="0 0 24 24"><path d="M6 14a5 5 0 119-3 3.5 3.5 0 11.5 6.5H6z" fill="#d0d8e8"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" stroke="#4aa0ff" stroke-width="2" stroke-linecap="round"/></svg>`,
  quake: `<svg viewBox="0 0 24 24"><path d="M3 14h3l2-6 3 12 3-9 2 4h5" fill="none" stroke="#d4923a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 19h18" stroke="#8a6a3a" stroke-width="2"/></svg>`,
  inspire: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="#ffe14a"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" stroke="#ffe14a" stroke-width="2" stroke-linecap="round"/></svg>`,
  fear: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#3a3a4a"/><circle cx="9" cy="10" r="1.5" fill="#fff"/><circle cx="15" cy="10" r="1.5" fill="#fff"/><path d="M8 15c1.5 2 6.5 2 8 0" stroke="#c44" stroke-width="2" fill="none"/></svg>`,
  spark: `<svg viewBox="0 0 24 24"><path d="M7 18L17 5" stroke="#c0c0c8" stroke-width="2.5"/><path d="M8 6h4v4" fill="none" stroke="#e05050" stroke-width="2"/><path d="M16 14h4v4" fill="none" stroke="#5080e0" stroke-width="2"/><circle cx="8" cy="17" r="2" fill="#e05050"/><circle cx="17" cy="6" r="2" fill="#5080e0"/></svg>`,
  truce: `<svg viewBox="0 0 24 24"><path d="M12 4v16" stroke="#e8e0d0" stroke-width="2"/><path d="M7 9c2 2 2 6 0 8M17 9c-2 2-2 6 0 8" stroke="#6bcf6b" stroke-width="2.5" fill="none"/><circle cx="12" cy="5" r="2" fill="#6bcf6b"/></svg>`,
  gift: `<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="10" rx="1" fill="#e07050"/><rect x="4" y="10" width="16" height="3" fill="#f09070"/><path d="M12 10v10" stroke="#fff3" stroke-width="2"/><path d="M12 10c-2-3-6-2-6 1h12c0-3-4-4-6-1z" fill="#e8c04a"/></svg>`,
  laws: `<svg viewBox="0 0 24 24"><path d="M12 4v16" stroke="#d4b08a" stroke-width="2"/><path d="M5 8h14M6 8v9M18 8v9M5 17h14" stroke="#d4b08a" stroke-width="2"/><circle cx="12" cy="5" r="2" fill="#e8c04a"/></svg>`,
  save: `<svg viewBox="0 0 24 24"><path d="M5 4h12l3 3v13H5V4z" fill="#5a8ac8"/><path d="M8 4v5h8V4" fill="#3a6a9a"/><rect x="8" y="14" width="8" height="5" fill="#c8e0ff"/></svg>`,
  load: `<svg viewBox="0 0 24 24"><path d="M4 7h11l4 4v9H4V7z" fill="#5a8ac8"/><path d="M12 11v7M9 15l3 3 3-3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
};

type CatId = 'view' | 'land' | 'nature' | 'disaster' | 'kingdom' | 'system';

interface ToolDef {
  id: Tool | 'laws' | 'save' | 'load';
  tip: string;
  cat: CatId;
  /** chip background */
  bg: string;
}

const TOOLS: ToolDef[] = [
  { id: 'pan', tip: 'Pan', cat: 'view', bg: '#3a6a9a' },
  { id: 'inspect', tip: 'Inspect', cat: 'view', bg: '#5a5a5a' },
  { id: 'paint', tip: 'Paint land', cat: 'land', bg: '#3a8a3a' },
  { id: 'sow', tip: 'Sow farm', cat: 'land', bg: '#3a8a3a' },
  { id: 'seed', tip: 'Plant kingdom', cat: 'land', bg: '#3a8a3a' },
  { id: 'fertility', tip: 'Fertility', cat: 'nature', bg: '#2a7a4a' },
  { id: 'rain', tip: 'Rain', cat: 'nature', bg: '#2a7a4a' },
  { id: 'fire', tip: 'Fire', cat: 'nature', bg: '#2a7a4a' },
  { id: 'blight', tip: 'Blight', cat: 'nature', bg: '#2a7a4a' },
  { id: 'lightning', tip: 'Lightning', cat: 'disaster', bg: '#8a5a20' },
  { id: 'quake', tip: 'Earthquake', cat: 'disaster', bg: '#8a5a20' },
  { id: 'inspire', tip: 'Inspire', cat: 'kingdom', bg: '#7a4a8a' },
  { id: 'fear', tip: 'Fear', cat: 'kingdom', bg: '#7a4a8a' },
  { id: 'spark', tip: 'Spark war', cat: 'kingdom', bg: '#7a4a8a' },
  { id: 'truce', tip: 'Truce', cat: 'kingdom', bg: '#7a4a8a' },
  { id: 'gift', tip: 'Gift', cat: 'kingdom', bg: '#7a4a8a' },
  { id: 'laws', tip: 'World laws', cat: 'system', bg: '#4a4a5a' },
  { id: 'save', tip: 'Save', cat: 'system', bg: '#4a4a5a' },
  { id: 'load', tip: 'Load', cat: 'system', bg: '#4a4a5a' },
];

const CATS: { id: CatId; label: string; color: string }[] = [
  { id: 'view', label: 'View', color: '#4a90d9' },
  { id: 'land', label: 'Land', color: '#5dce5a' },
  { id: 'nature', label: 'Nature', color: '#4ecf70' },
  { id: 'disaster', label: 'Disaster', color: '#e0a020' },
  { id: 'kingdom', label: 'Kingdom', color: '#c070e0' },
  { id: 'system', label: 'System', color: '#8a8a9a' },
];

const TERRAINS: { t: Terrain; color: string; tip: string }[] = [
  { t: T.WATER, color: '#1a4a6e', tip: 'Water' },
  { t: T.SAND, color: '#e0c080', tip: 'Sand' },
  { t: T.GRASS, color: '#5a9a48', tip: 'Grass' },
  { t: T.FOREST, color: '#2d8a3a', tip: 'Forest' },
  { t: T.ROCK, color: '#8a8a90', tip: 'Rock' },
];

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
      Pick a category, then a tool
    </div>
    <div id="tool-cats" class="panel"></div>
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
const catsEl = document.querySelector<HTMLDivElement>('#tool-cats')!;
const kingdomsEl = document.querySelector<HTMLDivElement>('#kingdoms')!;
const chronicleEl = document.querySelector<HTMLDivElement>('#chronicle')!;
const inspectEl = document.querySelector<HTMLDivElement>('#inspector')!;
const inspectBody = document.querySelector<HTMLDivElement>('#inspect-body')!;
const paintStrip = document.querySelector<HTMLDivElement>('#paint-strip')!;
const lawsPanel = document.querySelector<HTMLDivElement>('#laws-panel')!;
const helpEl = document.querySelector<HTMLDivElement>('#help')!;

document.getElementById('help-close')!.addEventListener('click', () => helpEl.classList.add('hidden'));
document.getElementById('inspect-close')!.addEventListener('click', () => {
  inspectEl.classList.remove('visible');
  world.selected = { type: null, id: 0 };
});

let activeCat: CatId = 'view';

function renderCats(): void {
  catsEl.innerHTML = '';
  for (const cat of CATS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-btn' + (cat.id === activeCat ? ' active' : '');
    btn.textContent = cat.label;
    if (cat.id === activeCat) {
      btn.style.background = cat.color;
      btn.style.color = '#1a1208';
    }
    btn.addEventListener('click', () => {
      activeCat = cat.id;
      renderCats();
      renderTools();
      lawsPanel.classList.remove('open');
    });
    catsEl.appendChild(btn);
  }
}

function renderTools(): void {
  toolsEl.innerHTML = '';
  const list = TOOLS.filter((t) => t.cat === activeCat);
  for (const tool of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn' + (world.tool === tool.id ? ' active' : '');
    btn.title = tool.tip;
    btn.dataset.tool = tool.id;
    btn.style.background = tool.bg;
    btn.innerHTML = ICONS[tool.id] ?? '';
    btn.addEventListener('click', () => onTool(tool.id));
    toolsEl.appendChild(btn);
  }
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
  renderTools();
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
    if (loaded) { world = loaded; log(world, 'World loaded.'); }
    return;
  }
  lawsPanel.classList.remove('open');
  setTool(id as Tool);
}

let world: World = createWorld();
let running = false;
let acc = 0;
let last = 0;

renderCats();
renderTools();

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
  return {
    x: cam.x + (sx - window.innerWidth / 2) / (cam.zoom * 16),
    y: cam.y + (sy - window.innerHeight / 2) / (cam.zoom * 16),
  };
}

let dragging = false;
let painting = false;
let lastMx = 0;
let lastMy = 0;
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
    pinching = true; dragging = false; painting = false;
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
    world.camera.x -= (midX - pinchMidX) / (newZoom * 16);
    world.camera.y -= (midY - pinchMidY) / (newZoom * 16);
    pinchMidX = midX; pinchMidY = midY;
  }
}, { passive: false });

canvas.addEventListener('touchend', (e) => { if (e.touches.length < 2) pinching = false; });
canvas.addEventListener('touchcancel', () => { pinching = false; });

canvas.addEventListener('pointerdown', (e) => {
  if (pinching) return;
  canvas.setPointerCapture(e.pointerId);
  lastMx = e.clientX; lastMy = e.clientY;
  const { x, y } = screenToWorld(e.clientX, e.clientY);
  const tx = x | 0, ty = y | 0;

  if (world.tool === 'pan' || e.button === 1 || e.button === 2) { dragging = true; return; }
  if (world.tool === 'inspect') { world.selected = pickAt(world, x, y); return; }
  if (world.tool === 'paint') { painting = true; paint(world, tx, ty, world.paintTerrain); return; }
  if (world.tool === 'sow') { paint(world, tx, ty, T.FARM); return; }
  if (world.tool === 'seed') { plantKingdom(world); return; }
  if (world.tool === 'lightning') { lightning(world, x, y); return; }
  if (world.tool === 'fertility') { fertility(world, x, y); return; }
  if (world.tool === 'blight') { blight(world, x, y); return; }
  if (world.tool === 'fire') {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = tx + dx, ny = ty + dy;
      if (nx < 0 || ny < 0 || nx >= 96 || ny >= 96) continue;
      const i = ny * 96 + nx;
      if (world.terrain[i] === T.FOREST) { world.terrain[i] = T.GRASS; world.woodLeft[i] = 0; }
    }
    world.flash = 0.15; log(world, 'Fire races through the trees.'); return;
  }
  if (world.tool === 'rain') {
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const nx = tx + dx, ny = ty + dy;
      if (nx < 0 || ny < 0 || nx >= 96 || ny >= 96) continue;
      const i = ny * 96 + nx;
      if (world.terrain[i] === T.SAND) world.terrain[i] = T.GRASS;
    }
    log(world, 'Rain softens the earth.'); return;
  }
  if (world.tool === 'quake') { quake(world, x, y); return; }
  if (world.tool === 'inspire' || world.tool === 'fear' || world.tool === 'gift') {
    let best = world.kingdoms[0]; let bestD = Infinity;
    for (const k of world.kingdoms) {
      const d = Math.hypot(k.keepX - x, k.keepY - y);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (!best) return;
    if (world.tool === 'inspire') inspire(world, best.id);
    else if (world.tool === 'fear') fear(world, best.id);
    else { best.wood += 20; best.stone += 12; best.food += 25; log(world, `The gods gift supplies to ${best.name}.`, best.id); }
    return;
  }
  if (world.tool === 'spark' && world.kingdoms.length >= 2) {
    sparkWar(world, world.kingdoms[0].id, world.kingdoms[1].id); return;
  }
  if (world.tool === 'truce') { forceTruce(world); return; }
});

canvas.addEventListener('pointermove', (e) => {
  if (pinching) return;
  if (dragging) {
    world.camera.x -= (e.clientX - lastMx) / (world.camera.zoom * 16);
    world.camera.y -= (e.clientY - lastMy) / (world.camera.zoom * 16);
    lastMx = e.clientX; lastMy = e.clientY; return;
  }
  if (painting && world.tool === 'paint') {
    const { x, y } = screenToWorld(e.clientX, e.clientY);
    paint(world, x | 0, y | 0, world.paintTerrain);
  }
});
canvas.addEventListener('pointerup', () => { dragging = false; painting = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; painting = false; });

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

function frame(now: number): void {
  if (!running) return;
  const realDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!world.paused && world.speed > 0) {
    acc += realDt * world.speed;
    while (acc >= TICK_DT) { tick(world, TICK_DT); acc -= TICK_DT; }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - realDt);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - realDt);
  drawWorld(ctx, world, window.innerWidth, window.innerHeight);
  drawMinimap(ctx, world, window.innerWidth - 118, window.innerHeight - 220, 100);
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
      if (k) { world.camera.x = k.keepX + 1; world.camera.y = k.keepY + 1; }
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
