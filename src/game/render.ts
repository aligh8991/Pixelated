/** Pixel art renderer — half-size characters (8px) */

import {
  MAP_W,
  MAP_H,
  TILE,
  CHAR_SIZE,
  T,
  type World,
  type Building,
  type Person,
} from './types';

const TILE_CACHE_SIZE = 16;
let tileCanvas: HTMLCanvasElement | null = null;
let tileCtx: CanvasRenderingContext2D | null = null;
let tilesReady = false;

function P(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function buildTileCache(): void {
  tileCanvas = document.createElement('canvas');
  tileCanvas.width = TILE_CACHE_SIZE * 8;
  tileCanvas.height = TILE_CACHE_SIZE;
  tileCtx = tileCanvas.getContext('2d')!;
  const c = tileCtx;

  // 0 water
  drawTileAt(c, 0, () => {
    P(c, '#1a3a5c', 0, 0, 16, 16);
    P(c, '#2a4a6c', 2, 4, 4, 2);
    P(c, '#2a4a6c', 9, 10, 5, 2);
    P(c, '#3a6a8c', 5, 7, 3, 1);
  });
  // 1 sand
  drawTileAt(c, 1, () => {
    P(c, '#c2a36b', 0, 0, 16, 16);
    P(c, '#d4b87a', 3, 5, 2, 2);
    P(c, '#b09058', 10, 9, 3, 2);
  });
  // 2 grass
  drawTileAt(c, 2, () => {
    P(c, '#3d6b3a', 0, 0, 16, 16);
    P(c, '#4a7c45', 1, 2, 2, 2);
    P(c, '#4a7c45', 8, 6, 2, 2);
    P(c, '#2f5530', 12, 11, 2, 2);
    P(c, '#5a8c50', 5, 10, 1, 2);
  });
  // 3 forest
  drawTileAt(c, 3, () => {
    P(c, '#3d6b3a', 0, 0, 16, 16);
    P(c, '#2a4a28', 4, 10, 3, 5);
    P(c, '#1e3a1c', 5, 11, 1, 3);
    P(c, '#2d5a30', 2, 4, 8, 7);
    P(c, '#3a6a38', 3, 3, 6, 3);
    P(c, '#245028', 4, 2, 4, 2);
  });
  // 4 rock
  drawTileAt(c, 4, () => {
    P(c, '#3d6b3a', 0, 0, 16, 16);
    P(c, '#6a6a6a', 2, 5, 11, 9);
    P(c, '#8a8a8a', 3, 4, 9, 4);
    P(c, '#5a5a5a', 4, 10, 7, 3);
    P(c, '#9a9a9a', 5, 5, 3, 2);
  });
  // 5 farm
  drawTileAt(c, 5, () => {
    P(c, '#5a7a3a', 0, 0, 16, 16);
    P(c, '#c2a04a', 1, 3, 14, 2);
    P(c, '#c2a04a', 1, 7, 14, 2);
    P(c, '#c2a04a', 1, 11, 14, 2);
    P(c, '#8a9a4a', 2, 4, 2, 1);
    P(c, '#8a9a4a', 8, 8, 2, 1);
  });
  // 6 keep
  drawTileAt(c, 6, () => {
    P(c, '#5a4a3a', 1, 4, 14, 12);
    P(c, '#7a6a4a', 1, 2, 14, 4);
    P(c, '#4a3a2a', 3, 8, 4, 8);
    P(c, '#3a2a1a', 4, 9, 2, 3);
    P(c, '#8a7a5a', 10, 6, 3, 3);
  });
  // 7 palisade
  drawTileAt(c, 7, () => {
    P(c, '#6a4a28', 2, 2, 12, 12);
    P(c, '#8a6a38', 3, 1, 2, 14);
    P(c, '#8a6a38', 7, 1, 2, 14);
    P(c, '#8a6a38', 11, 1, 2, 14);
  });
  // 8 wall
  drawTileAt(c, 8, () => {
    P(c, '#6a6a6a', 1, 1, 14, 14);
    P(c, '#8a8a8a', 2, 2, 12, 5);
    P(c, '#5a5a5a', 2, 9, 5, 4);
    P(c, '#5a5a5a', 9, 9, 5, 4);
    P(c, '#9a9a9a', 3, 3, 3, 2);
  });
  // 9 gate
  drawTileAt(c, 9, () => {
    P(c, '#5a4a2a', 0, 0, 16, 16);
    P(c, '#3a2a1a', 4, 3, 8, 13);
    P(c, '#2a1a0a', 6, 5, 4, 8);
    P(c, '#8a7a4a', 1, 1, 3, 14);
    P(c, '#8a7a4a', 12, 1, 3, 14);
  });
  // 10 tower
  drawTileAt(c, 10, () => {
    P(c, '#5a5a5a', 3, 4, 10, 12);
    P(c, '#7a7a7a', 2, 2, 12, 5);
    P(c, '#4a4a4a', 5, 8, 6, 4);
    P(c, '#9a9a9a', 4, 3, 2, 2);
    P(c, '#9a9a9a', 10, 3, 2, 2);
  });
  // 11 stockpile
  drawTileAt(c, 11, () => {
    P(c, '#5a4a2a', 2, 6, 12, 8);
    P(c, '#c2a04a', 3, 4, 4, 4);
    P(c, '#8a6a3a', 8, 5, 5, 3);
    P(c, '#a0a0a0', 4, 8, 3, 3);
  });
  // 12 quarry
  drawTileAt(c, 12, () => {
    P(c, '#5a5a5a', 1, 4, 14, 11);
    P(c, '#8a8a8a', 3, 2, 10, 6);
    P(c, '#4a4a4a', 5, 9, 6, 4);
  });
  // 13 ram
  drawTileAt(c, 13, () => {
    P(c, '#5a3a1a', 1, 6, 14, 6);
    P(c, '#3a2a1a', 0, 8, 4, 4);
    P(c, '#8a6a3a', 12, 5, 4, 4);
    P(c, '#4a3a2a', 4, 4, 8, 3);
  });
  // 14 catapult
  drawTileAt(c, 14, () => {
    P(c, '#5a4a2a', 2, 8, 12, 5);
    P(c, '#3a2a1a', 6, 3, 3, 8);
    P(c, '#6a5a3a', 3, 4, 10, 2);
    P(c, '#8a8a8a', 10, 2, 3, 3);
  });
  // 15 grave / ruin
  drawTileAt(c, 15, () => {
    P(c, '#3d6b3a', 0, 0, 16, 16);
    P(c, '#7a7a7a', 6, 4, 4, 10);
    P(c, '#9a9a9a', 4, 4, 8, 3);
  });

  tilesReady = true;
}

function drawTileAt(c: CanvasRenderingContext2D, index: number, fn: () => void): void {
  c.save();
  c.translate(index * TILE_CACHE_SIZE, 0);
  fn();
  c.restore();
}

const BUILD_TILE: Record<string, number> = {
  keep: 6,
  palisade: 7,
  wall: 8,
  gate: 9,
  tower: 10,
  stockpile: 11,
  farm: 5,
  quarry: 12,
  ram: 13,
  catapult: 14,
  ladder: 7,
  banner: 6,
  grave: 15,
  ruin: 15,
};

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  w: World,
  canvasW: number,
  canvasH: number
): void {
  if (!tilesReady) buildTileCache();

  const cam = w.camera;
  const zoom = cam.zoom;
  const shakeX = w.shake > 0 ? (Math.random() - 0.5) * 8 * w.shake : 0;
  const shakeY = w.shake > 0 ? (Math.random() - 0.5) * 8 * w.shake : 0;

  ctx.save();
  ctx.fillStyle = '#0a1520';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // flash
  if (w.flash > 0) {
    ctx.fillStyle = `rgba(255,255,240,${w.flash * 0.5})`;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  ctx.translate(canvasW / 2 + shakeX, canvasH / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x * TILE, -cam.y * TILE);

  // visible tile range
  const margin = 2;
  const x0 = Math.max(0, Math.floor(cam.x - canvasW / (2 * zoom * TILE)) - margin);
  const y0 = Math.max(0, Math.floor(cam.y - canvasH / (2 * zoom * TILE)) - margin);
  const x1 = Math.min(MAP_W, Math.ceil(cam.x + canvasW / (2 * zoom * TILE)) + margin);
  const y1 = Math.min(MAP_H, Math.ceil(cam.y + canvasH / (2 * zoom * TILE)) + margin);

  // terrain
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      const sx = t * TILE_CACHE_SIZE;
      ctx.drawImage(
        tileCanvas!,
        sx, 0, TILE_CACHE_SIZE, TILE_CACHE_SIZE,
        x * TILE, y * TILE, TILE, TILE
      );
    }
  }

  // buildings (y-sort with people later)
  const drawList: { y: number; draw: () => void }[] = [];

  for (const b of w.buildings) {
    if (b.x + b.w < x0 || b.y + b.h < y0 || b.x > x1 || b.y > y1) continue;
    drawList.push({
      y: b.y + b.h,
      draw: () => drawBuilding(ctx, w, b),
    });
  }

  // people — half size
  for (const p of w.people) {
    if (p.hp <= 0) continue;
    if (p.x < x0 - 1 || p.y < y0 - 1 || p.x > x1 + 1 || p.y > y1 + 1) continue;
    drawList.push({
      y: p.y,
      draw: () => drawPerson(ctx, p),
    });
  }

  // wolves — half size
  for (const wolf of w.wolves) {
    drawList.push({
      y: wolf.y,
      draw: () => drawWolf(ctx, wolf.x, wolf.y),
    });
  }

  // projectiles
  for (const proj of w.projectiles) {
    drawList.push({
      y: proj.y,
      draw: () => {
        ctx.fillStyle = proj.kind === 'boulder' ? '#888' : '#ddd';
        const s = proj.kind === 'boulder' ? 4 : 2;
        ctx.fillRect(proj.x * TILE - s / 2, proj.y * TILE - s / 2, s, s);
      },
    });
  }

  drawList.sort((a, b) => a.y - b.y);
  for (const item of drawList) item.draw();

  // kingdom banners
  for (const k of w.kingdoms) {
    const bx = (k.keepX + 1) * TILE;
    const by = k.keepY * TILE - 6;
    ctx.fillStyle = k.banner;
    ctx.fillRect(bx - 2, by, 4, 10);
    ctx.fillStyle = k.color;
    ctx.fillRect(bx - 1, by + 1, 2, 4);
  }

  // selection highlight
  if (w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p) {
      ctx.strokeStyle = '#fff8';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x * TILE - CHAR_SIZE / 2 - 1, p.y * TILE - CHAR_SIZE - 1, CHAR_SIZE + 2, CHAR_SIZE + 2);
    }
  }

  ctx.restore();
}

function drawBuilding(ctx: CanvasRenderingContext2D, w: World, b: Building): void {
  const tileIndex = BUILD_TILE[b.kind] ?? 6;
  const sx = tileIndex * TILE_CACHE_SIZE;

  for (let dy = 0; dy < b.h; dy++) {
    for (let dx = 0; dx < b.w; dx++) {
      ctx.drawImage(
        tileCanvas!,
        sx, 0, TILE_CACHE_SIZE, TILE_CACHE_SIZE,
        (b.x + dx) * TILE, (b.y + dy) * TILE, TILE, TILE
      );
    }
  }

  // construction progress bar
  if (!b.done) {
    const px = b.x * TILE;
    const py = b.y * TILE - 3;
    ctx.fillStyle = '#0008';
    ctx.fillRect(px, py, TILE * b.w, 2);
    ctx.fillStyle = '#e8c04a';
    ctx.fillRect(px, py, TILE * b.w * b.progress, 2);
  }

  // hp bar if damaged
  if (b.done && b.hp < b.maxHp) {
    const px = b.x * TILE;
    const py = b.y * TILE - 3;
    ctx.fillStyle = '#0008';
    ctx.fillRect(px, py, TILE * b.w, 2);
    ctx.fillStyle = b.hp < b.maxHp * 0.4 ? '#c44' : '#4c4';
    ctx.fillRect(px, py, TILE * b.w * (b.hp / b.maxHp), 2);
  }

  // kingdom tint on keep
  if (b.kind === 'keep') {
    const k = w.kingdoms.find((kk) => kk.id === b.kid);
    if (k) {
      ctx.fillStyle = k.color + '55';
      ctx.fillRect(b.x * TILE + 2, b.y * TILE + 2, 6, 4);
    }
  }
}

/** Half-size person sprite (8×8) */
function drawPerson(ctx: CanvasRenderingContext2D, p: Person): void {
  const px = p.x * TILE - CHAR_SIZE / 2;
  const py = p.y * TILE - CHAR_SIZE;

  // shadow
  ctx.fillStyle = '#0004';
  ctx.fillRect(px + 1, py + CHAR_SIZE - 1, CHAR_SIZE - 2, 2);

  // body
  ctx.fillStyle = p.color;
  ctx.fillRect(px + 2, py + 3, 4, 4);

  // head
  ctx.fillStyle = '#e0c0a0';
  ctx.fillRect(px + 2, py + 1, 4, 3);

  // role accent
  if (p.role === 'spear') {
    ctx.fillStyle = '#aaa';
    ctx.fillRect(px + 6, py, 1, 7);
  } else if (p.role === 'archer') {
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(px + 1, py + 3, 2, 3);
  } else if (p.role === 'mason') {
    ctx.fillStyle = '#888';
    ctx.fillRect(px + 5, py + 4, 2, 2);
  } else if (p.role === 'farmer') {
    ctx.fillStyle = '#c2a04a';
    ctx.fillRect(px + 1, py + 5, 2, 2);
  } else if (p.role === 'woodcutter') {
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(px + 5, py + 2, 2, 4);
  }

  // carrying
  if (p.carrying?.wood) {
    ctx.fillStyle = '#6a4a28';
    ctx.fillRect(px, py + 4, 2, 2);
  }
  if (p.carrying?.stone) {
    ctx.fillStyle = '#888';
    ctx.fillRect(px, py + 4, 2, 2);
  }
}

function drawWolf(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const px = x * TILE - CHAR_SIZE / 2;
  const py = y * TILE - CHAR_SIZE + 2;

  ctx.fillStyle = '#0004';
  ctx.fillRect(px + 1, py + 6, 6, 2);

  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(px + 1, py + 2, 6, 4);
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(px + 5, py + 1, 3, 3);
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(px, py + 3, 2, 2);
  // eye
  ctx.fillStyle = '#c44';
  ctx.fillRect(px + 6, py + 2, 1, 1);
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

  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const t = w.terrain[ty * MAP_W + tx];
      let color = '#3d6b3a';
      if (t === T.WATER) color = '#1a3a5c';
      else if (t === T.SAND) color = '#c2a36b';
      else if (t === T.FOREST) color = '#2a4a28';
      else if (t === T.ROCK) color = '#6a6a6a';
      else if (t === T.FARM) color = '#c2a04a';
      ctx.fillStyle = color;
      ctx.fillRect(x + tx * scale, y + ty * scale, Math.ceil(scale), Math.ceil(scale));
    }
  }

  for (const k of w.kingdoms) {
    ctx.fillStyle = k.color;
    ctx.fillRect(x + k.keepX * scale - 1, y + k.keepY * scale - 1, 3, 3);
  }

  // camera rect
  const cam = w.camera;
  ctx.strokeStyle = '#fff8';
  ctx.lineWidth = 1;
  const cw = (ctx.canvas.width / (cam.zoom * TILE)) * scale;
  const ch = (ctx.canvas.height / (cam.zoom * TILE)) * scale;
  ctx.strokeRect(x + cam.x * scale - cw / 2, y + cam.y * scale - ch / 2, cw, ch);
}
