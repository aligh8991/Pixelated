/** Pixel art renderer — LOD zoom + redesigned buildings */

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

const TS = 16; // tile cache size
let tileCanvas: HTMLCanvasElement | null = null;
let tilesReady = false;

function P(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function buildTileCache(): void {
  tileCanvas = document.createElement('canvas');
  tileCanvas.width = TS * 16;
  tileCanvas.height = TS;
  const c = tileCanvas.getContext('2d')!;

  const at = (i: number, fn: () => void) => {
    c.save();
    c.translate(i * TS, 0);
    fn();
    c.restore();
  };

  // 0 water
  at(0, () => {
    P(c, '#153a5c', 0, 0, 16, 16);
    P(c, '#1e4a70', 1, 3, 5, 2);
    P(c, '#1e4a70', 8, 9, 6, 2);
    P(c, '#2a5a80', 4, 12, 4, 1);
  });
  // 1 sand
  at(1, () => {
    P(c, '#c4a66e', 0, 0, 16, 16);
    P(c, '#d4b87e', 2, 4, 3, 2);
    P(c, '#b09058', 9, 10, 4, 2);
  });
  // 2 grass
  at(2, () => {
    P(c, '#3a6b38', 0, 0, 16, 16);
    P(c, '#4a7c45', 2, 3, 2, 2);
    P(c, '#4a7c45', 9, 7, 2, 2);
    P(c, '#2f5530', 12, 11, 2, 2);
    P(c, '#5a8c50', 5, 10, 1, 2);
  });
  // 3 forest
  at(3, () => {
    P(c, '#3a6b38', 0, 0, 16, 16);
    P(c, '#2a4a28', 5, 10, 3, 5);
    P(c, '#1e3a1c', 6, 11, 1, 3);
    P(c, '#2d5a30', 2, 3, 10, 8);
    P(c, '#3a6a38', 4, 2, 6, 4);
    P(c, '#245028', 5, 1, 4, 2);
  });
  // 4 rock
  at(4, () => {
    P(c, '#3a6b38', 0, 0, 16, 16);
    P(c, '#6a6a6a', 2, 5, 12, 9);
    P(c, '#8a8a8a', 3, 4, 10, 4);
    P(c, '#5a5a5a', 4, 10, 8, 3);
    P(c, '#9a9a9a', 5, 5, 3, 2);
  });
  // 5 farm
  at(5, () => {
    P(c, '#4a6a30', 0, 0, 16, 16);
    P(c, '#c2a04a', 1, 3, 14, 2);
    P(c, '#c2a04a', 1, 7, 14, 2);
    P(c, '#c2a04a', 1, 11, 14, 2);
    P(c, '#8a9a4a', 3, 4, 2, 1);
    P(c, '#8a9a4a', 10, 8, 2, 1);
  });
  // 6 keep (chunky Stronghold-ish)
  at(6, () => {
    P(c, '#4a3a2a', 0, 6, 16, 10);
    P(c, '#6a5a3a', 0, 3, 16, 5);
    P(c, '#3a2a1a', 0, 2, 3, 4);
    P(c, '#3a2a1a', 13, 2, 3, 4);
    P(c, '#3a2a1a', 5, 1, 6, 3);
    P(c, '#2a1a0a', 6, 8, 4, 8);
    P(c, '#8a7a4a', 11, 6, 3, 3);
    P(c, '#c2a04a', 12, 7, 1, 1);
  });
  // 7 palisade
  at(7, () => {
    P(c, '#5a3a18', 1, 2, 14, 13);
    P(c, '#7a5a28', 2, 0, 2, 16);
    P(c, '#7a5a28', 7, 0, 2, 16);
    P(c, '#7a5a28', 12, 0, 2, 16);
    P(c, '#8a6a38', 2, 0, 2, 3);
    P(c, '#8a6a38', 7, 0, 2, 3);
    P(c, '#8a6a38', 12, 0, 2, 3);
  });
  // 8 stone wall
  at(8, () => {
    P(c, '#5a5a5a', 0, 1, 16, 15);
    P(c, '#7a7a7a', 0, 1, 16, 5);
    P(c, '#4a4a4a', 1, 8, 6, 5);
    P(c, '#4a4a4a', 9, 8, 6, 5);
    P(c, '#8a8a8a', 2, 2, 3, 2);
    P(c, '#8a8a8a', 10, 3, 3, 2);
    P(c, '#3a3a3a', 0, 0, 16, 2);
  });
  // 9 gate
  at(9, () => {
    P(c, '#5a4a2a', 0, 0, 16, 16);
    P(c, '#7a6a3a', 0, 0, 3, 16);
    P(c, '#7a6a3a', 13, 0, 3, 16);
    P(c, '#3a2a12', 3, 2, 10, 14);
    P(c, '#2a1a08', 5, 4, 6, 10);
    P(c, '#c2a04a', 11, 8, 1, 2);
  });
  // 10 tower
  at(10, () => {
    P(c, '#5a5a5a', 2, 5, 12, 11);
    P(c, '#7a7a7a', 1, 2, 14, 5);
    P(c, '#4a4a4a', 4, 8, 8, 5);
    P(c, '#3a3a3a', 1, 1, 3, 3);
    P(c, '#3a3a3a', 12, 1, 3, 3);
    P(c, '#3a3a3a', 6, 0, 4, 3);
    P(c, '#9a9a9a', 3, 3, 2, 2);
    P(c, '#9a9a9a', 11, 3, 2, 2);
  });
  // 11 stockpile
  at(11, () => {
    P(c, '#5a4a2a', 1, 7, 14, 8);
    P(c, '#c2a04a', 2, 4, 5, 5);
    P(c, '#8a6a3a', 8, 5, 6, 4);
    P(c, '#a0a0a0', 3, 9, 4, 3);
    P(c, '#6a5a3a', 1, 6, 14, 2);
  });
  // 12 quarry
  at(12, () => {
    P(c, '#5a5a5a', 1, 5, 14, 10);
    P(c, '#8a8a8a', 2, 2, 12, 6);
    P(c, '#4a4a4a', 4, 9, 8, 4);
    P(c, '#9a9a9a', 5, 3, 3, 2);
  });
  // 13 ram
  at(13, () => {
    P(c, '#5a3a1a', 1, 7, 14, 6);
    P(c, '#3a2a1a', 0, 9, 4, 4);
    P(c, '#8a6a3a', 12, 6, 4, 4);
    P(c, '#4a3a2a', 4, 5, 8, 3);
    P(c, '#2a1a0a', 14, 7, 2, 3);
  });
  // 14 catapult
  at(14, () => {
    P(c, '#5a4a2a', 2, 9, 12, 5);
    P(c, '#3a2a1a', 6, 3, 3, 9);
    P(c, '#6a5a3a', 3, 5, 10, 2);
    P(c, '#8a8a8a', 10, 2, 3, 3);
  });
  // 15 grave/ruin
  at(15, () => {
    P(c, '#3a6b38', 0, 0, 16, 16);
    P(c, '#6a6a6a', 5, 5, 6, 10);
    P(c, '#8a8a8a', 3, 4, 10, 3);
  });

  tilesReady = true;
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

/** LOD: 0 = far, 1 = mid, 2 = near */
function lodLevel(zoom: number): 0 | 1 | 2 {
  if (zoom < 0.7) return 0;
  if (zoom < 1.35) return 1;
  return 2;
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
  const shakeX = w.shake > 0 ? (Math.random() - 0.5) * 8 * w.shake : 0;
  const shakeY = w.shake > 0 ? (Math.random() - 0.5) * 8 * w.shake : 0;

  ctx.save();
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

  // Terrain — always
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      // Far LOD: simplify forest/rock to grass-tinted blobs via same tiles but skip micro detail is already in tile
      ctx.drawImage(
        tileCanvas!,
        t * TS, 0, TS, TS,
        x * TILE, y * TILE, TILE, TILE
      );
    }
  }

  const drawList: { y: number; draw: () => void }[] = [];

  // Buildings
  for (const b of w.buildings) {
    if (b.x + b.w < x0 || b.y + b.h < y0 || b.x > x1 || b.y > y1) continue;

    if (lod === 0) {
      // Far: solid color blocks only
      drawList.push({
        y: b.y + b.h,
        draw: () => {
          const k = w.kingdoms.find((kk) => kk.id === b.kid);
          const col =
            b.kind === 'keep' ? (k?.color ?? '#888') :
            b.kind === 'wall' || b.kind === 'palisade' || b.kind === 'gate' || b.kind === 'tower' ? '#666' :
            b.kind === 'farm' ? '#c2a04a' :
            '#555';
          ctx.fillStyle = col;
          ctx.fillRect(b.x * TILE, b.y * TILE, b.w * TILE, b.h * TILE);
        },
      });
      continue;
    }

    drawList.push({
      y: b.y + b.h,
      draw: () => drawBuilding(ctx, w, b, lod),
    });
  }

  // People — mid+: simple dots; near: sprites
  if (lod >= 1) {
    for (const p of w.people) {
      if (p.hp <= 0) continue;
      if (p.x < x0 - 1 || p.y < y0 - 1 || p.x > x1 + 1 || p.y > y1 + 1) continue;
      drawList.push({
        y: p.y,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x * TILE - 2, p.y * TILE - 2, 4, 4);
          } else {
            drawPerson(ctx, p);
          }
        },
      });
    }
  }

  // Wolves — near only for sprites; mid as dark dots
  if (lod >= 1) {
    for (const wolf of w.wolves) {
      drawList.push({
        y: wolf.y,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = '#444';
            ctx.fillRect(wolf.x * TILE - 2, wolf.y * TILE - 2, 4, 4);
          } else {
            drawWolf(ctx, wolf.x, wolf.y);
          }
        },
      });
    }
  }

  // Projectiles — near only
  if (lod === 2) {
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
  }

  drawList.sort((a, b) => a.y - b.y);
  for (const item of drawList) item.draw();

  // Kingdom markers always visible
  for (const k of w.kingdoms) {
    const bx = (k.keepX + 1) * TILE;
    const by = k.keepY * TILE - (lod === 0 ? 2 : 6);
    ctx.fillStyle = k.banner;
    ctx.fillRect(bx - 2, by, 4, lod === 0 ? 6 : 10);
    ctx.fillStyle = k.color;
    ctx.fillRect(bx - 1, by + 1, 2, lod === 0 ? 3 : 4);
  }

  // Selection
  if (lod === 2 && w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p) {
      ctx.strokeStyle = '#fff8';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x * TILE - CHAR_SIZE / 2 - 1, p.y * TILE - CHAR_SIZE - 1, CHAR_SIZE + 2, CHAR_SIZE + 2);
    }
  }

  ctx.restore();
}

function drawBuilding(ctx: CanvasRenderingContext2D, w: World, b: Building, lod: 1 | 2): void {
  const tileIndex = BUILD_TILE[b.kind] ?? 6;
  const sx = tileIndex * TS;

  for (let dy = 0; dy < b.h; dy++) {
    for (let dx = 0; dx < b.w; dx++) {
      ctx.drawImage(
        tileCanvas!,
        sx, 0, TS, TS,
        (b.x + dx) * TILE, (b.y + dy) * TILE, TILE, TILE
      );
    }
  }

  if (lod < 2) return;

  if (!b.done) {
    const px = b.x * TILE;
    const py = b.y * TILE - 3;
    ctx.fillStyle = '#0008';
    ctx.fillRect(px, py, TILE * b.w, 2);
    ctx.fillStyle = '#e8c04a';
    ctx.fillRect(px, py, TILE * b.w * b.progress, 2);
  }

  if (b.done && b.hp < b.maxHp) {
    const px = b.x * TILE;
    const py = b.y * TILE - 3;
    ctx.fillStyle = '#0008';
    ctx.fillRect(px, py, TILE * b.w, 2);
    ctx.fillStyle = b.hp < b.maxHp * 0.4 ? '#c44' : '#4c4';
    ctx.fillRect(px, py, TILE * b.w * (b.hp / b.maxHp), 2);
  }

  if (b.kind === 'keep') {
    const k = w.kingdoms.find((kk) => kk.id === b.kid);
    if (k) {
      ctx.fillStyle = k.color + '88';
      ctx.fillRect(b.x * TILE + 4, b.y * TILE + 4, 8, 5);
    }
  }
}

function drawPerson(ctx: CanvasRenderingContext2D, p: Person): void {
  const px = p.x * TILE - CHAR_SIZE / 2;
  const py = p.y * TILE - CHAR_SIZE;

  ctx.fillStyle = '#0004';
  ctx.fillRect(px + 1, py + CHAR_SIZE - 1, CHAR_SIZE - 2, 2);

  ctx.fillStyle = p.color;
  ctx.fillRect(px + 2, py + 3, 4, 4);

  ctx.fillStyle = '#e0c0a0';
  ctx.fillRect(px + 2, py + 1, 4, 3);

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
  ctx.strokeStyle = '#2a3d52';
  ctx.strokeRect(x - 2, y - 2, size + 4, size + 4);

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

  const cam = w.camera;
  ctx.strokeStyle = '#fff8';
  ctx.lineWidth = 1;
  const cw = (ctx.canvas.width / (cam.zoom * TILE)) * scale;
  const ch = (ctx.canvas.height / (cam.zoom * TILE)) * scale;
  ctx.strokeRect(x + cam.x * scale - cw / 2, y + cam.y * scale - ch / 2, cw, ch);
}
