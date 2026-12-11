/**
 * Pixelated renderer — MiniWorldSprites pack
 * Animated units, oriented walls, building variants
 */

import {
  MAP_W, MAP_H, TILE, T,
  type World, type Building, type Person,
} from './types';
import {
  spritesReady,
  kingdomColorName,
  dirFromDelta,
  drawUnit,
  drawBuildingSprite,
  drawTreeSprite,
  drawBoar,
  drawWallSegment,
} from './sprites';

const TS = 32;
let tileCanvas: HTMLCanvasElement | null = null;
let tilesReady = false;

function px(c: CanvasRenderingContext2D, col: string, x: number, y: number, w = 1, h = 1): void {
  c.fillStyle = col;
  c.fillRect(x | 0, y | 0, w, h);
}

function buildTileCache(): void {
  tileCanvas = document.createElement('canvas');
  tileCanvas.width = TS * 16;
  tileCanvas.height = TS;
  const c = tileCanvas.getContext('2d')!;
  const at = (i: number, fn: () => void) => {
    c.save(); c.translate(i * TS, 0); fn(); c.restore();
  };
  at(0, () => {
    px(c, '#3a9fd4', 0, 0, 32, 32);
    px(c, '#4ab0e4', 4, 6, 8, 3);
    px(c, '#2a80b4', 0, 28, 32, 4);
  });
  at(1, () => {
    px(c, '#e8d49a', 0, 0, 32, 32);
    px(c, '#f0e0aa', 6, 8, 6, 3);
  });
  at(2, () => {
    px(c, '#5cb84a', 0, 0, 32, 32);
    px(c, '#6cc85a', 4, 5, 3, 3);
    px(c, '#4ca83a', 20, 18, 3, 3);
  });
  at(3, () => px(c, '#4ca83a', 0, 0, 32, 32));
  at(4, () => {
    px(c, '#5cb84a', 0, 0, 32, 32);
    px(c, '#9a9aaa', 4, 12, 24, 16);
  });
  at(5, () => {
    px(c, '#6cbc48', 0, 0, 32, 32);
    for (let row = 0; row < 4; row++) {
      px(c, row % 2 ? '#d4b040' : '#e8c850', 2, 4 + row * 7, 28, 5);
    }
  });
  for (let i = 6; i < 16; i++) at(i, () => px(c, '#5cb84a', 0, 0, 32, 32));
  tilesReady = true;
}

function isInteriorBuilding(kind: string): boolean {
  return (
    kind === 'keep' ||
    kind === 'stockpile' ||
    kind === 'granary' ||
    kind === 'tower' ||
    kind === 'quarry' ||
    kind === 'farm'
  );
}

export function personInsideBuilding(w: World, p: Person): Building | null {
  for (const b of w.buildings) {
    if (!b.done && b.kind !== 'farm') continue;
    if (!isInteriorBuilding(b.kind)) continue;
    if (p.x >= b.x && p.y >= b.y && p.x < b.x + b.w && p.y < b.y + b.h) return b;
  }
  return null;
}

function lodLevel(zoom: number): 0 | 1 | 2 {
  if (zoom < 0.45) return 0;
  if (zoom < 0.85) return 1;
  return 2;
}

/** Unit draw scale — MiniWorld 16px base */
function unitScale(zoom: number): number {
  if (zoom < 0.45) return 1.2;
  if (zoom < 0.85) return 1.6;
  if (zoom < 1.3) return 2.0;
  return 2.5;
}

function personDir(p: Person): { row: number; flip: boolean; moving: boolean } {
  if (p.path && p.path.length > 0) {
    const t = p.path[0];
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.01) {
      const d = dirFromDelta(dx, dy);
      return { ...d, moving: true };
    }
  }
  return { row: 0, flip: false, moving: false };
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  w: World,
  canvasW: number,
  canvasH: number
): void {
  if (!tilesReady) buildTileCache();

  const cam = w.camera;
  const zoom = cam.zoom;
  const lod = lodLevel(zoom);
  const uScale = unitScale(zoom);
  const timeMs = performance.now();
  const shakeX = w.shake > 0 ? (Math.random() - 0.5) * 8 * w.shake : 0;
  const shakeY = w.shake > 0 ? (Math.random() - 0.5) * 8 * w.shake : 0;
  const useSprites = spritesReady();

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0a1520';
  ctx.fillRect(0, 0, canvasW, canvasH);
  if (w.flash > 0) {
    ctx.fillStyle = `rgba(255,255,240,${w.flash * 0.5})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  ctx.translate(canvasW / 2 + shakeX, canvasH / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x * TILE, -cam.y * TILE);

  const margin = 2;
  const x0 = Math.max(0, Math.floor(cam.x - canvasW / (2 * zoom * TILE)) - margin);
  const y0 = Math.max(0, Math.floor(cam.y - canvasH / (2 * zoom * TILE)) - margin);
  const x1 = Math.min(MAP_W, Math.ceil(cam.x + canvasW / (2 * zoom * TILE)) + margin);
  const y1 = Math.min(MAP_H, Math.ceil(cam.y + canvasH / (2 * zoom * TILE)) + margin);

  // Terrain
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      const src = t === T.FOREST ? 3 : t;
      ctx.drawImage(tileCanvas!, src * TS, 0, TS, TS, x * TILE, y * TILE, TILE, TILE);
    }
  }

  type Item = { y: number; z: number; draw: () => void };
  const list: Item[] = [];

  // Trees
  if (lod >= 1) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (w.terrain[y * MAP_W + x] !== T.FOREST) continue;
        let covered = false;
        for (const b of w.buildings) {
          if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) {
            covered = true; break;
          }
        }
        if (covered) continue;
        const seed = (x * 73856093) ^ (y * 19349663);
        const ox = ((seed & 7) - 3) * 0.1;
        const oy = (((seed >> 3) & 7) - 3) * 0.08;
        const variant = (seed >> 6) & 7;
        const sc = 1.6 + ((seed >> 8) & 3) * 0.25;
        list.push({
          y: y + 0.95 + oy,
          z: 0,
          draw: () => {
            const cx = (x + 0.5 + ox) * TILE;
            const cy = (y + 0.98 + oy) * TILE;
            if (useSprites && drawTreeSprite(ctx, cx, cy, sc, variant)) return;
            ctx.fillStyle = '#2a9a38';
            ctx.beginPath();
            ctx.arc(cx, cy - 10, 8, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      }
    }
  }

  // Buildings
  for (const b of w.buildings) {
    if (b.x + b.w < x0 || b.y + b.h < y0 || b.x > x1 || b.y > y1) continue;
    list.push({
      y: b.y + b.h,
      z: 1,
      draw: () => drawBuilding(ctx, w, b, lod, useSprites),
    });
  }

  // People
  if (lod >= 1) {
    for (const p of w.people) {
      if (p.hp <= 0) continue;
      if (p.x < x0 - 1 || p.y < y0 - 1 || p.x > x1 + 1 || p.y > y1 + 1) continue;
      if (personInsideBuilding(w, p)) continue;
      list.push({
        y: p.y,
        z: 2,
        draw: () => {
          const cx = p.x * TILE;
          const cy = p.y * TILE;
          const color = kingdomColorName(p.kid);
          const { row, flip, moving } = personDir(p);
          const sc = lod === 1 ? uScale * 0.85 : uScale;
          if (useSprites && drawUnit(ctx, p.role, color, cx, cy, sc, row, flip, timeMs + p.id * 37, moving)) {
            return;
          }
          // fallback
          ctx.fillStyle = p.color;
          ctx.fillRect(cx - 4, cy - 10, 8, 10);
        },
      });
    }
    for (const wolf of w.wolves) {
      list.push({
        y: wolf.y,
        z: 2,
        draw: () => {
          const cx = wolf.x * TILE;
          const cy = wolf.y * TILE;
          const flip = (wolf.id & 1) === 0;
          if (useSprites && drawBoar(ctx, cx, cy, uScale, timeMs + wolf.id * 50, flip)) return;
          ctx.fillStyle = '#5a5a62';
          ctx.fillRect(cx - 6, cy - 6, 12, 8);
        },
      });
    }
  }

  if (lod === 2) {
    for (const proj of w.projectiles) {
      list.push({
        y: proj.y,
        z: 3,
        draw: () => {
          ctx.fillStyle = proj.kind === 'boulder' ? '#888' : '#eee';
          const s = proj.kind === 'boulder' ? 5 : 3;
          ctx.fillRect(proj.x * TILE - s / 2, proj.y * TILE - s / 2, s, s);
        },
      });
    }
  }

  list.sort((a, b) => (a.y - b.y) || (a.z - b.z));
  for (const item of list) item.draw();

  // Selected nameplate
  if (lod === 2 && w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p && !personInsideBuilding(w, p)) {
      const label = p.name;
      ctx.font = 'bold 11px system-ui,sans-serif';
      const tw = ctx.measureText(label).width;
      const lx = p.x * TILE - tw / 2 - 5;
      const ly = p.y * TILE - 16 * uScale - 8;
      ctx.fillStyle = '#1a2430f0';
      ctx.fillRect(lx, ly, tw + 10, 14);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx, ly, tw + 10, 14);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, lx + 5, ly + 11);
    }
  }

  ctx.restore();
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  w: World,
  b: Building,
  lod: 0 | 1 | 2,
  useSprites: boolean
): void {
  const px0 = b.x * TILE;
  const py0 = b.y * TILE;
  const bw = b.w * TILE;
  const bh = b.h * TILE;
  const cx = px0 + bw / 2;
  const cy = py0 + bh;
  const color = kingdomColorName(b.kid);

  if (lod === 0) {
    const k = w.kingdoms.find((kk) => kk.id === b.kid);
    ctx.fillStyle = k?.color ?? '#c45a32';
    ctx.fillRect(px0 + 4, py0 + 4, bw - 8, bh - 8);
    return;
  }

  // Walls / palisades — orient by footprint
  if (b.kind === 'palisade' || b.kind === 'wall' || b.kind === 'gate') {
    const vertical = b.h > b.w;
    if (useSprites && drawWallSegment(ctx, px0, py0, bw, bh, vertical)) {
      drawBuildBars(ctx, b, px0, py0, bw, lod);
      return;
    }
  }

  let targetH = Math.max(bh * 1.05, TILE * 0.9);
  if (b.kind === 'keep' || b.kind === 'banner') targetH = Math.max(bh * 1.2, TILE * 1.8);
  if (b.kind === 'tower') targetH = Math.max(bh * 1.4, TILE * 1.5);
  if (b.kind === 'farm') targetH = bh;

  // Construction: fade / scale incomplete
  if (!b.done && b.kind !== 'farm') {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.65 * b.progress;
    const ok = useSprites && drawBuildingSprite(ctx, b.kind, color, cx, cy, targetH * (0.7 + 0.3 * b.progress), b.id);
    ctx.restore();
    if (ok) {
      drawBuildBars(ctx, b, px0, py0, bw, lod);
      return;
    }
  } else {
    if (useSprites && drawBuildingSprite(ctx, b.kind, color, cx, cy, targetH, b.id)) {
      drawBuildBars(ctx, b, px0, py0, bw, lod);
      return;
    }
  }

  // Fallback box
  const k = w.kingdoms.find((kk) => kk.id === b.kid);
  ctx.fillStyle = '#c4a06a';
  ctx.fillRect(px0 + 4, py0 + bh * 0.4, bw - 8, bh * 0.55);
  ctx.fillStyle = k?.color ?? '#c45a32';
  ctx.beginPath();
  ctx.moveTo(px0 + 2, py0 + bh * 0.42);
  ctx.lineTo(px0 + bw / 2, py0 + 2);
  ctx.lineTo(px0 + bw - 2, py0 + bh * 0.42);
  ctx.closePath();
  ctx.fill();
}

function drawBuildBars(
  ctx: CanvasRenderingContext2D,
  b: Building,
  px0: number,
  py0: number,
  bw: number,
  lod: number
): void {
  if (lod < 2) return;
  if (!b.done) {
    ctx.fillStyle = '#0008';
    ctx.fillRect(px0, py0 - 4, bw, 3);
    ctx.fillStyle = '#e8c04a';
    ctx.fillRect(px0, py0 - 4, bw * b.progress, 3);
  } else if (b.hp < b.maxHp) {
    ctx.fillStyle = '#0008';
    ctx.fillRect(px0, py0 - 4, bw, 3);
    ctx.fillStyle = b.hp < b.maxHp * 0.4 ? '#c44' : '#4c4';
    ctx.fillRect(px0, py0 - 4, bw * (b.hp / b.maxHp), 3);
  }
}

export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  w: World,
  x: number,
  y: number,
  size: number
): void {
  const scale = size / MAP_W;
  ctx.fillStyle = '#0a1520ee';
  ctx.fillRect(x - 2, y - 2, size + 4, size + 4);
  ctx.strokeStyle = '#3a4a5c';
  ctx.strokeRect(x - 2, y - 2, size + 4, size + 4);
  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const t = w.terrain[ty * MAP_W + tx];
      let color = '#5cb84a';
      if (t === T.WATER) color = '#3a9fd4';
      else if (t === T.SAND) color = '#e8d49a';
      else if (t === T.FOREST) color = '#2a8a38';
      else if (t === T.ROCK) color = '#9a9aaa';
      else if (t === T.FARM) color = '#e8c850';
      ctx.fillStyle = color;
      ctx.fillRect(x + tx * scale, y + ty * scale, Math.ceil(scale), Math.ceil(scale));
    }
  }
  for (const k of w.kingdoms) {
    ctx.fillStyle = k.color;
    ctx.fillRect(x + k.keepX * scale - 1, y + k.keepY * scale - 1, 3, 3);
  }
  const cam = w.camera;
  ctx.strokeStyle = '#fff8';
  ctx.lineWidth = 1;
  const cw = (ctx.canvas.width / (cam.zoom * TILE)) * scale;
  const ch = (ctx.canvas.height / (cam.zoom * TILE)) * scale;
  ctx.strokeRect(x + cam.x * scale - cw / 2, y + cam.y * scale - ch / 2, cw, ch);
}
