/**
 * Pixelated — Sandbox God Sim
 * Watch kingdoms rise, fortify, and wage war. Interfere when you wish.
 */

import './style.css';
import { TICK_DT, T, type Tool, type Terrain } from './game/types';
import { createWorld, paint, lightning, fertility, blight, quake, plantKingdom, pickAt, inspect, saveWorld, loadWorld, log } from './game/world';
import { tick } from './game/sim';
import { sparkWar, forceTruce, inspire, fear } from './game/combat';
import { drawWorld, drawMinimap } from './game/render';

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <canvas id="game-canvas"></canvas>
  <div id="title-screen">
    <h1>PIXELATED</h1>
    <p>A sandbox god sim. Kingdoms farm, wall, and war on their own.
       You watch from above — paint the land, spark wars, or let the island tell its story.</p>
    <button id="btn-start">Enter the Island</button>
  </div>
  <div id="hud" style="display:none">
    <div id="kingdoms"></div>
    <div id="top-bar" class="panel">
      <div class="stat"><span>Year</span><strong id="stat-year">1</strong></div>
      <div class="stat"><span>Season</span><strong id="stat-season">spring</strong></div>
      <div class="stat"><span>Folk</span><strong id="stat-pop">0</strong></div>
      <div class="stat"><span>Wolves</span><strong id="stat-wolves">0</strong></div>
      <div id="speed-controls">
        <button data-speed="0">❚❚</button>
        <button data-speed="1" class="active">1×</button>
        <button data-speed="3">3×</button>
        <button data-speed="10">10×</button>
      </div>
    </div>
    <div id="help" class="panel">
      Drag to pan · Scroll to zoom<br>
      Tools on the left · Click to act
    </div>
    <div id="tools" class="panel"></div>
    <div id="paint-strip" class="panel"></div>
    <div id="laws-panel" class="panel">
      <strong style="margin-bottom:4px">World Laws</strong>
      <label><input type="checkbox" data-law="hunger" checked> Hunger</label>
      <label><input type="checkbox" data-law="aging" checked> Aging</label>
      <label><input type="checkbox" data-law="beasts" checked> Beasts</label>
      <label><input type="checkbox" data-law="sieges" checked> Sieges</label>
      <label><input type="checkbox" data-law="seasons" checked> Seasons</label>
    </div>
    <div id="chronicle" class="panel"></div>
    <div id="inspector" class="panel">
      <div class="label">Inspector</div>
      <div id="inspect-body">Click something to inspect.</div>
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
const inspectBody = document.querySelector<HTMLDivElement>('#inspect-body')!;
const paintStrip = document.querySelector<HTMLDivElement>('#paint-strip')!;
const lawsPanel = document.querySelector<HTMLDivElement>('#laws-panel')!;

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------
const TOOLS: { id: Tool; icon: string; tip: string }[] = [
  { id: 'pan', icon: '✋', tip: 'Pan' },
  { id: 'inspect', icon: '🔍', tip: 'Inspect' },
  { id: 'paint', icon: '🖌️', tip: 'Paint terrain' },
  { id: 'sow', icon: '🌾', tip: 'Sow farm' },
  { id: 'seed', icon: '🏰', tip: 'Plant kingdom' },
  { id: 'lightning', icon: '⚡', tip: 'Lightning' },
  { id: 'fertility', icon: '🌿', tip: 'Fertility' },
  { id: 'blight', icon: '☠️', tip: 'Blight' },
  { id: 'fire', icon: '🔥', tip: 'Fire (forest burn)' },
  { id: 'rain', icon: '💧', tip: 'Rain (grow grass)' },
  { id: 'quake', icon: '🌋', tip: 'Earthquake' },
  { id: 'inspire', icon: '✨', tip: 'Inspire kingdom' },
  { id: 'fear', icon: '💀', tip: 'Fear kingdom' },
  { id: 'spark', icon: '⚔️', tip: 'Spark war' },
  { id: 'truce', icon: '🕊️', tip: 'Force truce' },
  { id: 'gift', icon: '🎁', tip: 'Gift resources' },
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
  btn.className = 'tool-btn' + (tool.id === 'pan' ? ' active' : '');
  btn.textContent = tool.icon;
  btn.title = tool.tip;
  btn.dataset.tool = tool.id;
  btn.addEventListener('click', () => setTool(tool.id));
  toolsEl.appendChild(btn);
}

// laws toggle button
const lawsBtn = document.createElement('button');
lawsBtn.className = 'tool-btn';
lawsBtn.textContent = '⚖️';
lawsBtn.title = 'World laws';
lawsBtn.addEventListener('click', () => lawsPanel.classList.toggle('open'));
toolsEl.appendChild(lawsBtn);

// save / load
const saveBtn = document.createElement('button');
saveBtn.className = 'tool-btn';
saveBtn.textContent = '💾';
saveBtn.title = 'Save';
saveBtn.addEventListener('click', () => {
  localStorage.setItem('pixelated-save', saveWorld(world));
  log(world, 'World saved.');
});
toolsEl.appendChild(saveBtn);

const loadBtn = document.createElement('button');
loadBtn.className = 'tool-btn';
loadBtn.textContent = '📂';
loadBtn.title = 'Load';
loadBtn.addEventListener('click', () => {
  const data = localStorage.getItem('pixelated-save');
  if (!data) return;
  const loaded = loadWorld(data);
  if (loaded) {
    world = loaded;
    log(world, 'World loaded.');
  }
});
toolsEl.appendChild(loadBtn);

for (const tr of TERRAINS) {
  const btn = document.createElement('button');
  btn.className = 'terrain-btn';
  btn.style.background = tr.color;
  btn.title = tr.tip;
  btn.addEventListener('click', () => {
    world.paintTerrain = tr.t;
    paintStrip.querySelectorAll('.terrain-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
  if (tr.t === T.GRASS) btn.classList.add('active');
  paintStrip.appendChild(btn);
}

function setTool(tool: Tool): void {
  world.tool = tool;
  toolsEl.querySelectorAll('.tool-btn').forEach((b) => {
    b.classList.toggle('active', (b as HTMLElement).dataset.tool === tool);
  });
  paintStrip.classList.toggle('visible', tool === 'paint');
}

// ---------------------------------------------------------------------------
// World + loop
// ---------------------------------------------------------------------------
let world = createWorld();
let running = false;
let acc = 0;
let last = 0;

document.querySelector('#btn-start')!.addEventListener('click', () => {
  titleScreen.classList.add('hidden');
  hud.style.display = 'block';
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
});

// speed
document.querySelectorAll('#speed-controls button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const s = Number((btn as HTMLElement).dataset.speed);
    world.speed = s;
    world.paused = s === 0;
    document.querySelectorAll('#speed-controls button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// laws
lawsPanel.querySelectorAll('input[data-law]').forEach((input) => {
  input.addEventListener('change', () => {
    const law = (input as HTMLInputElement).dataset.law as keyof typeof world.laws;
    world.laws[law] = (input as HTMLInputElement).checked;
  });
});

// ---------------------------------------------------------------------------
// Input / camera
// ---------------------------------------------------------------------------
function resize(): void {
  canvas.width = window.innerWidth * devicePixelRatio;
  canvas.height = window.innerHeight * devicePixelRatio;
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function screenToWorld(sx: number, sy: number): { x: number; y: number } {
  const cam = world.camera;
  const zoom = cam.zoom;
  const x = cam.x + (sx - window.innerWidth / 2) / (zoom * 16);
  const y = cam.y + (sy - window.innerHeight / 2) / (zoom * 16);
  return { x, y };
}

let dragging = false;
let lastMx = 0;
let lastMy = 0;
let painting = false;

canvas.addEventListener('pointerdown', (e) => {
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

  if (world.tool === 'sow') {
    paint(world, tx, ty, T.FARM);
    return;
  }

  if (world.tool === 'seed') {
    plantKingdom(world);
    return;
  }

  if (world.tool === 'lightning') {
    lightning(world, x, y);
    return;
  }

  if (world.tool === 'fertility') {
    fertility(world, x, y);
    return;
  }

  if (world.tool === 'blight') {
    blight(world, x, y);
    return;
  }

  if (world.tool === 'fire') {
    // burn forests in radius
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = tx + dx;
        const ny = ty + dy;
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
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= 96 || ny >= 96) continue;
        const i = ny * 96 + nx;
        if (world.terrain[i] === T.SAND) world.terrain[i] = T.GRASS;
      }
    }
    log(world, 'Rain softens the earth.');
    return;
  }

  if (world.tool === 'quake') {
    quake(world, x, y);
    return;
  }

  if (world.tool === 'inspire') {
    // nearest kingdom
    let best = world.kingdoms[0];
    let bestD = Infinity;
    for (const k of world.kingdoms) {
      const d = Math.hypot(k.keepX - x, k.keepY - y);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (best) inspire(world, best.id);
    return;
  }

  if (world.tool === 'fear') {
    let best = world.kingdoms[0];
    let bestD = Infinity;
    for (const k of world.kingdoms) {
      const d = Math.hypot(k.keepX - x, k.keepY - y);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (best) fear(world, best.id);
    return;
  }

  if (world.tool === 'spark') {
    if (world.kingdoms.length >= 2) {
      sparkWar(world, world.kingdoms[0].id, world.kingdoms[1].id);
    }
    return;
  }

  if (world.tool === 'truce') {
    forceTruce(world);
    return;
  }

  if (world.tool === 'gift') {
    let best = world.kingdoms[0];
    let bestD = Infinity;
    for (const k of world.kingdoms) {
      const d = Math.hypot(k.keepX - x, k.keepY - y);
      if (d < bestD) { bestD = d; best = k; }
    }
    if (best) {
      best.wood += 20;
      best.stone += 12;
      best.food += 25;
      log(world, `The gods gift supplies to ${best.name}.`, best.id);
    }
    return;
  }
});

canvas.addEventListener('pointermove', (e) => {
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

canvas.addEventListener('pointerup', () => {
  dragging = false;
  painting = false;
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const { x, y } = screenToWorld(e.clientX, e.clientY);
  const factor = e.deltaY > 0 ? 0.9 : 1.1;
  const newZoom = Math.max(0.4, Math.min(4, world.camera.zoom * factor));
  // zoom toward cursor
  world.camera.x = x - (x - world.camera.x) * (world.camera.zoom / newZoom);
  world.camera.y = y - (y - world.camera.y) * (world.camera.zoom / newZoom);
  world.camera.zoom = newZoom;
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// keyboard
window.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    e.preventDefault();
    world.paused = !world.paused;
    world.speed = world.paused ? 0 : 1;
  }
  if (e.key === '1') setTool('pan');
  if (e.key === '2') setTool('inspect');
  if (e.key === '3') setTool('paint');
  if (e.key === '4') setTool('lightning');
});

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------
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

  // decay visual
  if (world.shake > 0) world.shake = Math.max(0, world.shake - realDt);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - realDt);

  drawWorld(ctx, world, window.innerWidth, window.innerHeight);

  // minimap bottom-right above inspector
  drawMinimap(ctx, world, window.innerWidth - 130, window.innerHeight - 220, 110);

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

  // kingdoms
  kingdomsEl.innerHTML = world.kingdoms.map((k) => `
    <div class="kingdom-chip ${world.selected.type === 'kingdom' && world.selected.id === k.id ? 'selected' : ''}" data-kid="${k.id}">
      <div class="swatch" style="background:${k.color}"></div>
      <div class="meta">
        <div class="name">${k.name}</div>
        <div class="sub">pop ${k.pop} · ${k.intent}${k.warTarget ? ' ⚔️' : ''}</div>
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

  // chronicle
  chronicleEl.innerHTML = world.chronicle.slice(0, 12).map((e) =>
    `<div class="entry"><strong>Y${e.year}</strong> ${e.text}</div>`
  ).join('');

  // inspector
  const text = inspect(world);
  inspectBody.textContent = text || 'Click something to inspect.';
}

// Expose for debug
(window as unknown as { __pixelated: () => typeof world }).__pixelated = () => world;
