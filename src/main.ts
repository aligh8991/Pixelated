import { loadSprites } from './game/sprites';
/**
 * Pixelated — WorldBox-like mobile god sim
 */

import './style.css';
import { TICK_DT, T, TILE, type Tool, type Terrain, type World } from './game/types';
import {
  createWorld, paint, lightning, fertility, blight, quake,
  plantKingdom, pickAt, inspect, saveWorld, loadWorld, log,
} from './game/world';
import { tick } from './game/sim';
import { sparkWar, forceTruce, inspire, fear } from './game/combat';
import { drawWorld, drawMinimap } from './game/render'

/** Bright filled WorldBox-style icons */
const ICONS: Record<string, string> = {
  pan: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#4aa0ff"/><circle cx="16" cy="16" r="4" fill="#fff"/><path d="M16 6v4M16 22v4M6 16h4M22 16h4" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  inspect: `<svg viewBox="0 0 32 32"><circle cx="13" cy="13" r="8" fill="#f0e8d8" stroke="#5a4030" stroke-width="2"/><rect x="19" y="19" width="4" height="10" rx="2" transform="rotate(-40 21 24)" fill="#5a4030"/><circle cx="13" cy="13" r="3" fill="#4aa0ff"/></svg>`,
  paint: `<svg viewBox="0 0 32 32"><path d="M6 24h8l12-12-6-6L6 18v6z" fill="#6bdf6b"/><circle cx="22" cy="10" r="4" fill="#ff5a5a"/><path d="M8 22h4" stroke="#3a9a3a" stroke-width="2"/></svg>`,
  sow: `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="24" rx="10" ry="4" fill="#8a6030"/><path d="M16 4c-2 5-8 7-8 14a8 8 0 0016 0c0-7-6-9-8-14z" fill="#4cd964"/><ellipse cx="16" cy="14" rx="3" ry="4" fill="#2a9a40"/></svg>`,
  seed: `<svg viewBox="0 0 32 32"><path d="M6 28h20v-2H6z" fill="#6a5040"/><path d="M8 26V14l8-10 8 10v12" fill="#e8b878"/><path d="M12 26v-6h8v6" fill="#5a4030"/><rect x="14" y="12" width="4" height="3" fill="#80e0ff"/></svg>`,
  lightning: `<svg viewBox="0 0 32 32"><path d="M18 2L8 16h7l-3 14 16-18h-8L18 2z" fill="#ffe14a"/><path d="M18 2l-6 10" stroke="#e0a020" stroke-width="1.5" fill="none"/></svg>`,
  fertility: `<svg viewBox="0 0 32 32"><path d="M16 28c6-6 10-10 10-16a10 10 0 10-20 0c0 6 4 10 10 16z" fill="#4cd964"/><circle cx="16" cy="13" r="4" fill="#b8f8c8"/></svg>`,
  blight: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#7a3a8a"/><path d="M10 10l12 12M22 10L10 22" stroke="#f080f0" stroke-width="3" stroke-linecap="round"/></svg>`,
  fire: `<svg viewBox="0 0 32 32"><path d="M16 3c0 5-5 7-6 13a7 7 0 0013.5-3c0-4-3-6-3-10-1.5-2-3-3-4.5 0z" fill="#ff6a2a"/><path d="M16 14c0 2-1.5 4-1.5 6a3.5 3.5 0 007 0c0-2-1.5-3-1.5-5" fill="#ffd24a"/></svg>`,
  rain: `<svg viewBox="0 0 32 32"><path d="M8 16a7 7 0 1112-5 5 5 0 112 9H8z" fill="#e0e8f4"/><path d="M10 23l-1.5 5M16 23l-1.5 5M22 23l-1.5 5" stroke="#4aa0ff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  quake: `<svg viewBox="0 0 32 32"><path d="M3 18h5l3-8 4 16 4-12 3 5h7" fill="none" stroke="#e8a040" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 26h26" stroke="#8a6030" stroke-width="2.5"/></svg>`,
  inspire: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="6" fill="#ffe14a"/><path d="M16 2v5M16 25v5M2 16h5M25 16h5M6 6l3.5 3.5M22.5 22.5L26 26M6 26l3.5-3.5M22.5 9.5L26 6" stroke="#ffe14a" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  fear: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#3a3a50"/><circle cx="11" cy="13" r="2.5" fill="#fff"/><circle cx="21" cy="13" r="2.5" fill="#fff"/><path d="M10 20c2 3 10 3 12 0" stroke="#e04040" stroke-width="2.5" fill="none"/></svg>`,
  spark: `<svg viewBox="0 0 32 32"><path d="M8 24L24 6" stroke="#c8c8d0" stroke-width="2.5"/><path d="M9 7h6v6" fill="none" stroke="#e04040" stroke-width="2.5"/><path d="M21 19h6v6" fill="none" stroke="#4080e0" stroke-width="2.5"/><circle cx="9" cy="23" r="3" fill="#e04040"/><circle cx="23" cy="8" r="3" fill="#4080e0"/></svg>`,
  truce: `<svg viewBox="0 0 32 32"><path d="M16 4v24" stroke="#e8e0d0" stroke-width="2.5"/><path d="M9 11c3 3 3 9 0 12M23 11c-3 3-3 9 0 12" stroke="#4cd964" stroke-width="3" fill="none"/><circle cx="16" cy="6" r="3" fill="#4cd964"/></svg>`,
  gift: `<svg viewBox="0 0 32 32"><rect x="5" y="13" width="22" height="14" rx="2" fill="#e86050"/><rect x="5" y="13" width="22" height="4" fill="#f08070"/><path d="M16 13v14" stroke="#fff6" stroke-width="2"/><path d="M16 13c-3-4-9-3-9 2h18c0-5-6-6-9-2z" fill="#f0c84a"/></svg>`,
  laws: `<svg viewBox="0 0 32 32"><path d="M16 5v22" stroke="#e0c090" stroke-width="2.5"/><path d="M6 10h20M8 10v12M24 10v12M6 22h20" stroke="#e0c090" stroke-width="2.5"/><circle cx="16" cy="6" r="3" fill="#f0c84a"/></svg>`,
  save: `<svg viewBox="0 0 32 32"><path d="M6 5h16l5 5v17H6V5z" fill="#4a90d9"/><path d="M10 5v7h10V5" fill="#2a6aaa"/><rect x="10" y="18" width="12" height="7" fill="#c8e4ff"/></svg>`,
  load: `<svg viewBox="0 0 32 32"><path d="M5 9h15l5 5v13H5V9z" fill="#4a90d9"/><path d="M16 14v10M12 20l4 4 4-4" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
};

type CatId = 'view' | 'land' | 'nature' | 'disaster' | 'kingdom' | 'system';

interface ToolDef {
  id: Tool | 'laws' | 'save' | 'load';
  tip: string;
  cat: CatId;
  chip: string;
}

const TOOLS: ToolDef[] = [
  { id: 'pan', tip: 'Pan', cat: 'view', chip: '#2a6aaa' },
  { id: 'inspect', tip: 'Inspect', cat: 'view', chip: '#5a5a5a' },
  { id: 'paint', tip: 'Paint', cat: 'land', chip: '#2a8a3a' },
  { id: 'sow', tip: 'Sow', cat: 'land', chip: '#2a8a3a' },
  { id: 'seed', tip: 'Kingdom', cat: 'land', chip: '#2a8a3a' },
  { id: 'fertility', tip: 'Fertility', cat: 'nature', chip: '#1a7a4a' },
  { id: 'rain', tip: 'Rain', cat: 'nature', chip: '#1a7a4a' },
  { id: 'fire', tip: 'Fire', cat: 'nature', chip: '#1a7a4a' },
  { id: 'blight', tip: 'Blight', cat: 'nature', chip: '#1a7a4a' },
  { id: 'lightning', tip: 'Lightning', cat: 'disaster', chip: '#8a5a18' },
  { id: 'quake', tip: 'Quake', cat: 'disaster', chip: '#8a5a18' },
  { id: 'inspire', tip: 'Inspire', cat: 'kingdom', chip: '#6a3a8a' },
  { id: 'fear', tip: 'Fear', cat: 'kingdom', chip: '#6a3a8a' },
  { id: 'spark', tip: 'War', cat: 'kingdom', chip: '#6a3a8a' },
  { id: 'truce', tip: 'Truce', cat: 'kingdom', chip: '#6a3a8a' },
  { id: 'gift', tip: 'Gift', cat: 'kingdom', chip: '#6a3a8a' },
  { id: 'laws', tip: 'Laws', cat: 'system', chip: '#3a3a4a' },
  { id: 'save', tip: 'Save', cat: 'system', chip: '#3a3a4a' },
  { id: 'load', tip: 'Load', cat: 'system', chip: '#3a3a4a' },
];

const CATS: { id: CatId; label: string }[] = [
  { id: 'view', label: 'View' },
  { id: 'land', label: 'Land' },
  { id: 'nature', label: 'Nature' },
  { id: 'disaster', label: 'Disaster' },
  { id: 'kingdom', label: 'Kingdom' },
  { id: 'system', label: 'System' },
];

const TERRAINS: { t: Terrain; color: string; tip: string }[] = [
  { t: T.WATER, color: '#2a7ab8', tip: 'Water' },
  { t: T.SAND, color: '#f0d090', tip: 'Sand' },
  { t: T.GRASS, color: '#5cb84a', tip: 'Grass' },
  { t: T.FOREST, color: '#2a9a38', tip: 'Forest' },
  { t: T.ROCK, color: '#9a9aa8', tip: 'Rock' },
];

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
    <div id="top-bar">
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
    <div id="help">
      <button type="button" class="close-btn" id="help-close" aria-label="Close">x</button>
      Pinch to zoom · Drag to pan<br>
      Tabs pick a tool group
    </div>
    <div id="power-bar">
      <div id="tool-cats"></div>
      <div id="tools"></div>
      <div id="paint-strip"></div>
      <div id="inspector">
        <button type="button" class="close-btn" id="inspect-close" aria-label="Close">x</button>
        <div class="label">Inspector</div>
        <div id="inspect-body">Select something.</div>
      </div>
    </div>
    <div id="laws-panel">
      <strong>World Laws</strong>
      <label><input type="checkbox" data-law="hunger" checked> Hunger</label>
      <label><input type="checkbox" data-law="aging" checked> Aging</label>
      <label><input type="checkbox" data-law="beasts" checked> Beasts</label>
      <label><input type="checkbox" data-law="sieges" checked> Sieges</label>
      <label><input type="checkbox" data-law="seasons" checked> Seasons</label>
    </div>
    <div id="chronicle"></div>
  </div>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const ctx = canvas.getContext('2d')!;
const titleScreen = document.querySelector<HTMLDivElement>('#title-screen')!;
const hud = document.querySelector<HTMLDivElement>('#hud')!;
const toolsEl = document.querySelector<HTMLDivElement>('#tools')!;
const catsEl = document.querySelector<HTMLDivElement>('#tool-cats')!;
const kingdomsEl = document.querySelector<HTMLDivElement>('#kingdoms')!;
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
let world: World = createWorld();

function renderCats(): void {
  catsEl.innerHTML = '';
  for (const cat of CATS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-btn' + (cat.id === activeCat ? ' active' : '');
    btn.textContent = cat.label;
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
  for (const tool of TOOLS.filter((t) => t.cat === activeCat)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn' + (world.tool === tool.id ? ' active' : '');
    btn.title = tool.tip;
    btn.dataset.tool = tool.id;
    btn.style.setProperty('--chip', tool.chip);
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
  if (id === 'laws') { lawsPanel.classList.toggle('open'); return; }
  if (id === 'save') {
    localStorage.setItem('pixelated-save', saveWorld(world));
    log(world, 'World saved.'); return;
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
    x: cam.x + (sx - window.innerWidth / 2) / (cam.zoom * TILE),
    y: cam.y + (sy - window.innerHeight / 2) / (cam.zoom * TILE),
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
    world.camera.x -= (midX - pinchMidX) / (newZoom * TILE);
    world.camera.y -= (midY - pinchMidY) / (newZoom * TILE);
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
      if (world.terrain[ny * 96 + nx] === T.SAND) world.terrain[ny * 96 + nx] = T.GRASS;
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
    else { best.wood += 20; best.stone += 12; best.food += 25; log(world, `Gifts for ${best.name}.`, best.id); }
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
    world.camera.x -= (e.clientX - lastMx) / (world.camera.zoom * TILE);
    world.camera.y -= (e.clientY - lastMy) / (world.camera.zoom * TILE);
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
  // minimap above power bar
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
        <div class="name">${k.name} <span style="opacity:.7;font-weight:500">${k.race ?? ''}</span></div>
        <div class="sub">pop ${k.pop} · P${(k.popularity|0)} · ${k.intent}${k.warTarget ? ' · ' + (k.warGoal || 'war') : ''}</div>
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

  const text = inspect(world);
  if (text && world.selected.type) {
    inspectBody.textContent = text;
    inspectEl.classList.add('visible');
  } else if (!world.selected.type) {
    inspectEl.classList.remove('visible');
  }
}

(window as unknown as { __pixelated: () => World }).__pixelated = () => world;

loadSprites().finally(() => { /* sprites ready or failed — game already running */ });
