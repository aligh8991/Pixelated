/** Pixel art renderer — WorldBox-soft buildings, LOD, hide units inside buildings */

import {
  MAP_W, MAP_H, TILE, T,
  type World, type Building, type Person,
} from './types';

const TS = 16;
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
  const at = (i: number, fn: () => void) => { c.save(); c.translate(i * TS, 0); fn(); c.restore(); };

  // 0 water
  at(0, () => {
    P(c, '#1a4a6e', 0, 0, 16, 16);
    P(c, '#246088', 2, 3, 5, 2);
    P(c, '#246088', 9, 10, 5, 2);
    P(c, '#2e70a0', 6, 7, 3, 1);
  });
  // 1 sand
  at(1, () => {
    P(c, '#e0c080', 0, 0, 16, 16);
    P(c, '#edd09a', 3, 4, 3, 2);
    P(c, '#c8a868', 10, 11, 4, 2);
  });
  // 2 grass
  at(2, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    
    P(c, '#6ab054', 2, 2, 2, 2);
    P(c, '#6ab054', 9, 6, 2, 2);
    P(c, '#4a8a38', 12, 12, 2, 2);
    P(c, '#7ac060', 5, 10, 1, 3);
    P(c, '#7ac060', 14, 4, 1, 2);
  });
  // 3 forest — soft WorldBox tree
  at(3, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#6a4a28', 7, 11, 2, 4);
    P(c, '#2d8a3a', 3, 4, 10, 8);
    P(c, '#3a9a48', 5, 2, 6, 5);
    P(c, '#48b058', 6, 1, 4, 3);
    P(c, '#228032', 4, 8, 3, 3);
  });
  // 4 rock
  at(4, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#8a8a90', 2, 6, 12, 8);
    P(c, '#a8a8b0', 3, 4, 10, 5);
    P(c, '#707078', 4, 11, 8, 3);
    P(c, '#c0c0c8', 5, 5, 3, 2);
  });
  // 5 farm
  at(5, () => {
    P(c, '#6a9a40', 0, 0, 16, 16);
    P(c, '#d4b04a', 1, 2, 14, 3);
    P(c, '#c4a040', 1, 6, 14, 3);
    P(c, '#d4b04a', 1, 10, 14, 3);
    P(c, '#e8d060', 2, 3, 2, 1);
    P(c, '#e8d060', 8, 7, 2, 1);
    P(c, '#e8d060', 5, 11, 2, 1);
  });
  // 6 keep — soft castle, readable
  at(6, () => {
    P(c, '#7a6a55', 1, 7, 14, 9);
    P(c, '#9a8a70', 1, 5, 14, 4);
    // towers
    P(c, '#6a5a48', 0, 2, 4, 8);
    P(c, '#6a5a48', 12, 2, 4, 8);
    P(c, '#8a7a60', 0, 2, 4, 3);
    P(c, '#8a7a60', 12, 2, 4, 3);
    // merlons
    P(c, '#5a4a38', 0, 1, 2, 2);
    P(c, '#5a4a38', 2, 0, 2, 3);
    P(c, '#5a4a38', 12, 0, 2, 3);
    P(c, '#5a4a38', 14, 1, 2, 2);
    // door
    P(c, '#3a2a1a', 6, 10, 4, 6);
    P(c, '#2a1a0a', 7, 11, 2, 4);
    // window
    P(c, '#c8e8ff', 3, 6, 2, 2);
    P(c, '#c8e8ff', 11, 6, 2, 2);
  });
  // 7 palisade — clear stakes
  at(7, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#8a5a28', 1, 4, 14, 11);
    P(c, '#a07030', 2, 1, 2, 14);
    P(c, '#a07030', 7, 0, 2, 15);
    P(c, '#a07030', 12, 1, 2, 14);
    P(c, '#c09040', 2, 1, 2, 3);
    P(c, '#c09040', 7, 0, 2, 3);
    P(c, '#c09040', 12, 1, 2, 3);
    P(c, '#6a4018', 1, 13, 14, 2);
  });
  // 8 stone wall — soft bricks + top
  at(8, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#808088', 0, 3, 16, 13);
    P(c, '#9898a0', 0, 3, 16, 4);
    P(c, '#686870', 1, 8, 6, 4);
    P(c, '#686870', 9, 8, 6, 4);
    P(c, '#b0b0b8', 2, 4, 3, 2);
    P(c, '#b0b0b8', 10, 5, 3, 2);
    // battlements
    P(c, '#707078', 0, 1, 3, 3);
    P(c, '#707078', 5, 0, 3, 4);
    P(c, '#707078', 10, 1, 3, 3);
    P(c, '#707078', 14, 0, 2, 4);
  });
  // 9 gate — readable arch
  at(9, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#808088', 0, 2, 16, 14);
    P(c, '#9898a0', 0, 2, 3, 14);
    P(c, '#9898a0', 13, 2, 3, 14);
    P(c, '#606068', 0, 0, 16, 3);
    // open arch
    P(c, '#3a4a2a', 4, 5, 8, 11);
    P(c, '#2a3a1a', 5, 6, 6, 10);
    P(c, '#c8e8ff', 1, 5, 2, 2);
    P(c, '#c8e8ff', 13, 5, 2, 2);
  });
  // 10 tower — tall readable
  at(10, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#787880', 3, 5, 10, 11);
    P(c, '#909098', 2, 2, 12, 5);
    P(c, '#686870', 5, 8, 6, 4);
    // crown
    P(c, '#606068', 2, 0, 3, 3);
    P(c, '#606068', 7, 0, 2, 2);
    P(c, '#606068', 11, 0, 3, 3);
    P(c, '#c8e8ff', 6, 4, 4, 3);
    P(c, '#b0b0b8', 4, 3, 2, 2);
    P(c, '#b0b0b8', 10, 3, 2, 2);
  });
  // 11 stockpile — crates + piles
  at(11, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#c8a040', 1, 8, 6, 6);
    P(c, '#d8b050', 1, 8, 6, 2);
    P(c, '#a08030', 2, 10, 4, 1);
    P(c, '#909098', 8, 9, 7, 5);
    P(c, '#b0b0b8', 8, 9, 7, 2);
    P(c, '#8a5a28', 4, 4, 8, 5);
    P(c, '#a07030', 4, 4, 8, 2);
  });
  // 12 quarry
  at(12, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#888890', 1, 5, 14, 10);
    P(c, '#a8a8b0', 2, 3, 12, 5);
    P(c, '#707078', 4, 10, 8, 4);
    P(c, '#c0c0c8', 5, 4, 3, 2);
    P(c, '#6a5a28', 11, 2, 2, 6);
  });
  // 13 ram
  at(13, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#8a5a28', 1, 8, 14, 5);
    P(c, '#6a4018', 0, 10, 4, 4);
    P(c, '#a07030', 12, 7, 4, 4);
    P(c, '#5a3a18', 4, 6, 8, 3);
    P(c, '#3a2a10', 14, 8, 2, 3);
  });
  // 14 catapult
  at(14, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#8a5a28', 2, 10, 12, 4);
    P(c, '#6a4018', 7, 4, 3, 9);
    P(c, '#a07030', 3, 6, 10, 2);
    P(c, '#909098', 11, 2, 4, 4);
  });
  // 15 grave
  at(15, () => {
    P(c, '#5a9a48', 0, 0, 16, 16);
    P(c, '#909098', 6, 5, 4, 10);
    P(c, '#b0b0b8', 4, 4, 8, 3);
  });

  tilesReady = true;
}

const BUILD_TILE: Record<string, number> = {
  keep: 6, palisade: 7, wall: 8, gate: 9, tower: 10,
  stockpile: 11, farm: 5, quarry: 12, ram: 13, catapult: 14,
  ladder: 7, banner: 6, grave: 15, ruin: 15,
};

/** Buildings that swallow unit sprites when occupied */
function isInteriorBuilding(kind: string): boolean {
  return kind === 'keep' || kind === 'stockpile' || kind === 'tower' || kind === 'quarry' || kind === 'farm';
}

export function personInsideBuilding(w: World, p: Person): Building | null {
  const px = p.x;
  const py = p.y;
  for (const b of w.buildings) {
    if (!b.done && b.kind !== 'farm') continue;
    if (!isInteriorBuilding(b.kind)) continue;
    if (px >= b.x && py >= b.y && px < b.x + b.w && py < b.y + b.h) return b;
  }
  return null;
}

function lodLevel(zoom: number): 0 | 1 | 2 {
  if (zoom < 0.7) return 0;
  if (zoom < 1.35) return 1;
  return 2;
}

/** Character pixel size scales with zoom/LOD so it matches building scale */
function charSize(zoom: number): number {
  if (zoom < 0.7) return 6;
  if (zoom < 1.2) return 8;
  if (zoom < 2) return 10;
  return 12;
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
  const cSize = charSize(zoom);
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

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      ctx.drawImage(tileCanvas!, t * TS, 0, TS, TS, x * TILE, y * TILE, TILE, TILE);
    }
  }

  type DrawItem = { y: number; z: number; draw: () => void };
  const list: DrawItem[] = [];

  for (const b of w.buildings) {
    if (b.x + b.w < x0 || b.y + b.h < y0 || b.x > x1 || b.y > y1) continue;
    const footY = b.y + b.h; // sort by foot of building
    if (lod === 0) {
      list.push({
        y: footY,
        z: 0,
        draw: () => {
          const k = w.kingdoms.find((kk) => kk.id === b.kid);
          let col = '#777';
          if (b.kind === 'keep') col = k?.color ?? '#888';
          else if (b.kind === 'farm') col = '#d4b04a';
          else if (b.kind === 'palisade') col = '#a07030';
          else if (b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower') col = '#888';
          ctx.fillStyle = col;
          ctx.fillRect(b.x * TILE, b.y * TILE, b.w * TILE, b.h * TILE);
        },
      });
    } else {
      list.push({
        y: footY,
        z: 0,
        draw: () => drawBuilding(ctx, w, b, lod),
      });
    }
  }

  if (lod >= 1) {
    for (const p of w.people) {
      if (p.hp <= 0) continue;
      if (p.x < x0 - 1 || p.y < y0 - 1 || p.x > x1 + 1 || p.y > y1 + 1) continue;
      // Hide while inside interior buildings
      if (personInsideBuilding(w, p)) continue;
      list.push({
        y: p.y,
        z: 1,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x * TILE - cSize / 3, p.y * TILE - cSize / 3, cSize * 0.66, cSize * 0.66);
          } else {
            drawPerson(ctx, p, cSize);
          }
        },
      });
    }
    for (const wolf of w.wolves) {
      list.push({
        y: wolf.y,
        z: 1,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = '#444';
            ctx.fillRect(wolf.x * TILE - 2, wolf.y * TILE - 2, 4, 4);
          } else {
            drawWolf(ctx, wolf.x, wolf.y, cSize);
          }
        },
      });
    }
  }

  if (lod === 2) {
    for (const proj of w.projectiles) {
      list.push({
        y: proj.y,
        z: 2,
        draw: () => {
          ctx.fillStyle = proj.kind === 'boulder' ? '#888' : '#ddd';
          const s = proj.kind === 'boulder' ? 4 : 2;
          ctx.fillRect(proj.x * TILE - s / 2, proj.y * TILE - s / 2, s, s);
        },
      });
    }
  }

  list.sort((a, b) => (a.y - b.y) || (a.z - b.z));
  for (const item of list) item.draw();

  // Banners / keep color accent only on keeps
  for (const k of w.kingdoms) {
    const bx = (k.keepX + 1) * TILE;
    const by = k.keepY * TILE - (lod === 0 ? 2 : 8);
    ctx.fillStyle = '#4a3a28';
    ctx.fillRect(bx - 1, by, 2, lod === 0 ? 8 : 12);
    ctx.fillStyle = k.banner;
    ctx.fillRect(bx + 1, by, 5, 4);
    ctx.fillStyle = k.color;
    ctx.fillRect(bx + 1, by + 1, 4, 2);
  }

  if (lod === 2 && w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p && !personInsideBuilding(w, p)) {
      ctx.strokeStyle = '#fff8';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x * TILE - cSize / 2 - 1, p.y * TILE - cSize - 1, cSize + 2, cSize + 2);
    }
  }

  ctx.restore();
}

function drawBuilding(ctx: CanvasRenderingContext2D, w: World, b: Building, lod: 1 | 2): void {
  const tileIndex = BUILD_TILE[b.kind] ?? 6;
  const sx = tileIndex * TS;
  for (let dy = 0; dy < b.h; dy++) {
    for (let dx = 0; dx < b.w; dx++) {
      ctx.drawImage(tileCanvas!, sx, 0, TS, TS, (b.x + dx) * TILE, (b.y + dy) * TILE, TILE, TILE);
    }
  }

  // Kingdom color strongly on keep only
  if (b.kind === 'keep') {
    const k = w.kingdoms.find((kk) => kk.id === b.kid);
    if (k) {
      ctx.fillStyle = k.color;
      ctx.fillRect(b.x * TILE + 5, b.y * TILE + 6, 6, 3);
      ctx.fillStyle = k.banner;
      ctx.fillRect(b.x * TILE + 6, b.y * TILE + 3, 4, 2);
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
}

function drawPerson(ctx: CanvasRenderingContext2D, p: Person, size: number): void {
  const s = size;
  const px = p.x * TILE - s / 2;
  const py = p.y * TILE - s;
  const military = p.role === 'spear' || p.role === 'archer' || p.role === 'rammer';

  // shadow
  ctx.fillStyle = '#0005';
  ctx.fillRect(px + 1, py + s - 1, s - 2, 2);

  if (military) {
    // armored body
    ctx.fillStyle = '#6a6a72';
    ctx.fillRect(px + 2, py + s * 0.35, s - 4, s * 0.4);
    // kingdom sash
    ctx.fillStyle = p.color;
    ctx.fillRect(px + 2, py + s * 0.45, s - 4, 2);
    // helmet
    ctx.fillStyle = '#8a8a92';
    ctx.fillRect(px + 2, py + 1, s - 4, s * 0.28);
    ctx.fillStyle = '#5a5a62';
    ctx.fillRect(px + 3, py + s * 0.18, s - 6, 2);
    // face slit
    ctx.fillStyle = '#e0c0a0';
    ctx.fillRect(px + s * 0.35, py + s * 0.2, s * 0.3, 2);
  } else {
    // civilian body = kingdom color
    ctx.fillStyle = p.color;
    ctx.fillRect(px + 2, py + s * 0.35, s - 4, s * 0.4);
    // head
    ctx.fillStyle = '#e0c0a0';
    ctx.fillRect(px + 2, py + 1, s - 4, s * 0.3);
  }

  // role props
  if (p.role === 'spear') {
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(px + s - 2, py, 2, s * 0.85);
    ctx.fillStyle = '#ddd';
    ctx.fillRect(px + s - 3, py, 3, 2);
  } else if (p.role === 'archer') {
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(px, py + s * 0.3, 2, s * 0.4);
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(px + 1, py + s * 0.25, 1, s * 0.2);
  } else if (p.role === 'mason') {
    ctx.fillStyle = '#aaa';
    ctx.fillRect(px + s - 3, py + s * 0.4, 3, 3);
  } else if (p.role === 'farmer') {
    ctx.fillStyle = '#e0c04a';
    ctx.fillRect(px, py + s * 0.5, 3, 3);
  } else if (p.role === 'woodcutter') {
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(px + s - 3, py + s * 0.25, 2, s * 0.45);
    ctx.fillStyle = '#aaa';
    ctx.fillRect(px + s - 4, py + s * 0.25, 4, 2);
  }

  if (p.carrying?.wood) {
    ctx.fillStyle = '#8a5a28';
    ctx.fillRect(px, py + s * 0.45, 3, 3);
  }
  if (p.carrying?.stone) {
    ctx.fillStyle = '#999';
    ctx.fillRect(px, py + s * 0.45, 3, 3);
  }
}

function drawWolf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = Math.max(8, size);
  const px = x * TILE - s / 2;
  const py = y * TILE - s + 2;
  ctx.fillStyle = '#0004';
  ctx.fillRect(px + 1, py + s - 2, s - 2, 2);
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(px + 1, py + 2, s - 2, s * 0.5);
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(px + s * 0.55, py + 1, s * 0.4, s * 0.35);
  ctx.fillStyle = '#c44';
  ctx.fillRect(px + s * 0.7, py + 2, 2, 2);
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
      let color = '#5a9a48';
      if (t === T.WATER) color = '#1a4a6e';
      else if (t === T.SAND) color = '#e0c080';
      else if (t === T.FOREST) color = '#2d8a3a';
      else if (t === T.ROCK) color = '#8a8a90';
      else if (t === T.FARM) color = '#d4b04a';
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
