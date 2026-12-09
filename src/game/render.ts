/** WorldBox-inspired pixel renderer */

import {
  MAP_W, MAP_H, TILE, T,
  type World, type Building, type Person,
} from './types';

const TS = 16;
let tileCanvas: HTMLCanvasElement | null = null;
let tilesReady = false;

function P(c: CanvasRenderingContext2D, col: string, x: number, y: number, w = 1, h = 1): void {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}

function buildTileCache(): void {
  tileCanvas = document.createElement('canvas');
  tileCanvas.width = TS * 16;
  tileCanvas.height = TS;
  const c = tileCanvas.getContext('2d')!;
  const at = (i: number, fn: () => void) => { c.save(); c.translate(i * TS, 0); fn(); c.restore(); };

  // 0 water — bright WorldBox blue
  at(0, () => {
    P(c, '#2a7ab8', 0, 0, 16, 16);
    P(c, '#3a90d0', 1, 3, 5, 2);
    P(c, '#3a90d0', 9, 9, 5, 2);
    P(c, '#5ab0e8', 6, 6, 3, 1);
  });
  // 1 sand
  at(1, () => {
    P(c, '#f0d090', 0, 0, 16, 16);
    P(c, '#ffe0a8', 3, 4, 3, 2);
    P(c, '#d8b870', 10, 11, 4, 2);
  });
  // 2 grass — vivid
  at(2, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#6cc85a', 2, 2, 2, 2);
    P(c, '#6cc85a', 9, 6, 2, 2);
    P(c, '#4aa838', 12, 12, 2, 2);
    P(c, '#7cd86a', 5, 10, 1, 3);
    P(c, '#7cd86a', 14, 4, 1, 2);
  });
  // 3 forest — round WorldBox canopy
  at(3, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#8a5a28', 7, 11, 2, 5);
    P(c, '#2a9a38', 2, 4, 12, 8);
    P(c, '#38b048', 4, 2, 8, 6);
    P(c, '#48c858', 5, 1, 6, 3);
    P(c, '#1a8030', 3, 9, 4, 3);
    P(c, '#1a8030', 10, 8, 3, 3);
  });
  // 4 rock
  at(4, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#9a9aa8', 2, 6, 12, 8);
    P(c, '#b8b8c4', 3, 4, 10, 5);
    P(c, '#787888', 4, 11, 8, 3);
    P(c, '#d0d0d8', 5, 5, 3, 2);
  });
  // 5 farm
  at(5, () => {
    P(c, '#6cbc48', 0, 0, 16, 16);
    P(c, '#e8c850', 1, 2, 14, 3);
    P(c, '#d4b040', 1, 6, 14, 3);
    P(c, '#e8c850', 1, 10, 14, 3);
    P(c, '#f8e070', 2, 3, 2, 1);
    P(c, '#f8e070', 8, 7, 2, 1);
  });
  // 6 keep / house — warm orange WorldBox hut
  at(6, () => {
    // wall
    P(c, '#d4924a', 2, 7, 12, 9);
    P(c, '#e8a85a', 2, 7, 12, 3);
    // roof
    P(c, '#c45a32', 1, 4, 14, 4);
    P(c, '#e07040', 2, 3, 12, 2);
    P(c, '#a04028', 3, 2, 10, 2);
    P(c, '#8a3020', 5, 1, 6, 2);
    // door
    P(c, '#5a3a20', 6, 11, 4, 5);
    P(c, '#3a2810', 7, 12, 2, 3);
    // window
    P(c, '#80e0ff', 4, 9, 2, 2);
    P(c, '#80e0ff', 10, 9, 2, 2);
  });
  // 7 palisade — wood stakes
  at(7, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#a06830', 1, 5, 14, 11);
    P(c, '#c48840', 2, 1, 2, 14);
    P(c, '#c48840', 7, 0, 2, 15);
    P(c, '#c48840', 12, 1, 2, 14);
    P(c, '#e0a050', 2, 1, 2, 3);
    P(c, '#e0a050', 7, 0, 2, 3);
    P(c, '#e0a050', 12, 1, 2, 3);
  });
  // 8 stone wall
  at(8, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#888898', 0, 3, 16, 13);
    P(c, '#a0a0b0', 0, 3, 16, 4);
    P(c, '#707080', 1, 8, 6, 4);
    P(c, '#707080', 9, 8, 6, 4);
    P(c, '#c0c0c8', 2, 4, 3, 2);
    P(c, '#606070', 0, 1, 3, 3);
    P(c, '#606070', 5, 0, 3, 4);
    P(c, '#606070', 10, 1, 3, 3);
    P(c, '#606070', 14, 0, 2, 4);
  });
  // 9 gate
  at(9, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#888898', 0, 2, 16, 14);
    P(c, '#a0a0b0', 0, 2, 3, 14);
    P(c, '#a0a0b0', 13, 2, 3, 14);
    P(c, '#3a5a2a', 4, 5, 8, 11);
    P(c, '#2a4a1a', 5, 6, 6, 10);
    P(c, '#80e0ff', 1, 5, 2, 2);
    P(c, '#80e0ff', 13, 5, 2, 2);
  });
  // 10 tower
  at(10, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#888898', 3, 5, 10, 11);
    P(c, '#a0a0b0', 2, 2, 12, 5);
    P(c, '#707080', 5, 8, 6, 4);
    P(c, '#606070', 2, 0, 3, 3);
    P(c, '#606070', 7, 0, 2, 2);
    P(c, '#606070', 11, 0, 3, 3);
    P(c, '#80e0ff', 6, 4, 4, 3);
  });
  // 11 stockpile
  at(11, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#e0b040', 1, 8, 6, 6);
    P(c, '#f0c850', 1, 8, 6, 2);
    P(c, '#a0a0a8', 8, 9, 7, 5);
    P(c, '#c0c0c8', 8, 9, 7, 2);
    P(c, '#a06830', 4, 4, 8, 5);
    P(c, '#c48840', 4, 4, 8, 2);
  });
  // 12 quarry
  at(12, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#909098', 1, 5, 14, 10);
    P(c, '#b0b0b8', 2, 3, 12, 5);
    P(c, '#707078', 4, 10, 8, 4);
  });
  // 13 ram
  at(13, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#a06830', 1, 8, 14, 5);
    P(c, '#704818', 0, 10, 4, 4);
    P(c, '#c48840', 12, 7, 4, 4);
    P(c, '#5a3a18', 4, 6, 8, 3);
  });
  // 14 catapult
  at(14, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#a06830', 2, 10, 12, 4);
    P(c, '#704818', 7, 4, 3, 9);
    P(c, '#c48840', 3, 6, 10, 2);
    P(c, '#909098', 11, 2, 4, 4);
  });
  // 15 grave
  at(15, () => {
    P(c, '#5cb84a', 0, 0, 16, 16);
    P(c, '#a0a0a8', 6, 5, 4, 10);
    P(c, '#c0c0c8', 4, 4, 8, 3);
  });

  tilesReady = true;
}

const BUILD_TILE: Record<string, number> = {
  keep: 6, palisade: 7, wall: 8, gate: 9, tower: 10,
  stockpile: 11, farm: 5, quarry: 12, ram: 13, catapult: 14,
  ladder: 7, banner: 6, grave: 15, ruin: 15,
};

function isInteriorBuilding(kind: string): boolean {
  return kind === 'keep' || kind === 'stockpile' || kind === 'tower' || kind === 'quarry' || kind === 'farm';
}

export function personInsideBuilding(w: World, p: Person): Building | null {
  const px = p.x, py = p.y;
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

function charSize(zoom: number): number {
  if (zoom < 0.7) return 6;
  if (zoom < 1.2) return 9;
  if (zoom < 2) return 11;
  return 13;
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

  type Item = { y: number; z: number; draw: () => void };
  const list: Item[] = [];

  for (const b of w.buildings) {
    if (b.x + b.w < x0 || b.y + b.h < y0 || b.x > x1 || b.y > y1) continue;
    const footY = b.y + b.h;
    if (lod === 0) {
      list.push({
        y: footY, z: 0,
        draw: () => {
          const k = w.kingdoms.find((kk) => kk.id === b.kid);
          let col = '#888';
          if (b.kind === 'keep') col = k?.color ?? '#d4924a';
          else if (b.kind === 'farm') col = '#e8c850';
          else if (b.kind === 'palisade') col = '#c48840';
          else if (b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower') col = '#9090a0';
          ctx.fillStyle = col;
          ctx.fillRect(b.x * TILE, b.y * TILE, b.w * TILE, b.h * TILE);
        },
      });
    } else {
      list.push({ y: footY, z: 0, draw: () => drawBuilding(ctx, w, b, lod) });
    }
  }

  if (lod >= 1) {
    for (const p of w.people) {
      if (p.hp <= 0) continue;
      if (p.x < x0 - 1 || p.y < y0 - 1 || p.x > x1 + 1 || p.y > y1 + 1) continue;
      if (personInsideBuilding(w, p)) continue;
      list.push({
        y: p.y, z: 1,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x * TILE - cSize / 3, p.y * TILE - cSize / 3, cSize * 0.7, cSize * 0.7);
          } else {
            drawPerson(ctx, p, cSize);
          }
        },
      });
    }
    for (const wolf of w.wolves) {
      list.push({
        y: wolf.y, z: 1,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = '#555';
            ctx.fillRect(wolf.x * TILE - 2, wolf.y * TILE - 2, 4, 4);
          } else drawWolf(ctx, wolf.x, wolf.y, cSize);
        },
      });
    }
  }

  if (lod === 2) {
    for (const proj of w.projectiles) {
      list.push({
        y: proj.y, z: 2,
        draw: () => {
          ctx.fillStyle = proj.kind === 'boulder' ? '#888' : '#eee';
          const s = proj.kind === 'boulder' ? 4 : 2;
          ctx.fillRect(proj.x * TILE - s / 2, proj.y * TILE - s / 2, s, s);
        },
      });
    }
  }

  list.sort((a, b) => (a.y - b.y) || (a.z - b.z));
  for (const item of list) item.draw();

  // Banners only
  for (const k of w.kingdoms) {
    const bx = (k.keepX + 1) * TILE;
    const by = k.keepY * TILE - (lod === 0 ? 2 : 8);
    ctx.fillStyle = '#4a3020';
    ctx.fillRect(bx - 1, by, 2, lod === 0 ? 8 : 12);
    ctx.fillStyle = k.banner;
    ctx.fillRect(bx + 1, by, 5, 4);
    ctx.fillStyle = k.color;
    ctx.fillRect(bx + 1, by + 1, 4, 2);
  }

  if (lod === 2 && w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p && !personInsideBuilding(w, p)) {
      // WorldBox-like nameplate
      const label = p.name;
      ctx.font = 'bold 10px sans-serif';
      const tw = ctx.measureText(label).width;
      const lx = p.x * TILE - tw / 2 - 4;
      const ly = p.y * TILE - cSize - 14;
      ctx.fillStyle = '#1a2430ee';
      ctx.fillRect(lx, ly, tw + 8, 12);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(lx, ly, tw + 8, 12);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, lx + 4, ly + 9);
    }
  }

  ctx.restore();
}

function drawBuilding(ctx: CanvasRenderingContext2D, w: World, b: Building, lod: 1 | 2): void {
  const sx = (BUILD_TILE[b.kind] ?? 6) * TS;
  for (let dy = 0; dy < b.h; dy++) {
    for (let dx = 0; dx < b.w; dx++) {
      ctx.drawImage(tileCanvas!, sx, 0, TS, TS, (b.x + dx) * TILE, (b.y + dy) * TILE, TILE, TILE);
    }
  }
  if (b.kind === 'keep') {
    const k = w.kingdoms.find((kk) => kk.id === b.kid);
    if (k) {
      ctx.fillStyle = k.color;
      ctx.fillRect(b.x * TILE + 5, b.y * TILE + 8, 6, 3);
    }
  }
  if (lod < 2) return;
  if (!b.done) {
    const px = b.x * TILE, py = b.y * TILE - 3;
    ctx.fillStyle = '#0008'; ctx.fillRect(px, py, TILE * b.w, 2);
    ctx.fillStyle = '#e8c04a'; ctx.fillRect(px, py, TILE * b.w * b.progress, 2);
  }
  if (b.done && b.hp < b.maxHp) {
    const px = b.x * TILE, py = b.y * TILE - 3;
    ctx.fillStyle = '#0008'; ctx.fillRect(px, py, TILE * b.w, 2);
    ctx.fillStyle = b.hp < b.maxHp * 0.4 ? '#c44' : '#4c4';
    ctx.fillRect(px, py, TILE * b.w * (b.hp / b.maxHp), 2);
  }
}

function drawPerson(ctx: CanvasRenderingContext2D, p: Person, size: number): void {
  const s = size;
  const px = p.x * TILE - s / 2;
  const py = p.y * TILE - s;
  const military = p.role === 'spear' || p.role === 'archer' || p.role === 'rammer';

  ctx.fillStyle = '#0005';
  ctx.fillRect(px + 1, py + s - 1, s - 2, 2);

  if (military) {
    ctx.fillStyle = '#707080';
    ctx.fillRect(px + 2, py + s * 0.35, s - 4, s * 0.42);
    ctx.fillStyle = p.color;
    ctx.fillRect(px + 2, py + s * 0.48, s - 4, 2);
    ctx.fillStyle = '#9090a0';
    ctx.fillRect(px + 2, py + 1, s - 4, s * 0.3);
    ctx.fillStyle = '#505060';
    ctx.fillRect(px + 3, py + s * 0.2, s - 6, 2);
    ctx.fillStyle = '#f0d0b0';
    ctx.fillRect(px + s * 0.35, py + s * 0.22, s * 0.3, 2);
  } else {
    ctx.fillStyle = p.color;
    ctx.fillRect(px + 2, py + s * 0.35, s - 4, s * 0.42);
    ctx.fillStyle = '#f0d0b0';
    ctx.fillRect(px + 2, py + 1, s - 4, s * 0.32);
  }

  if (p.role === 'spear') {
    ctx.fillStyle = '#ddd';
    ctx.fillRect(px + s - 2, py, 2, s * 0.85);
  } else if (p.role === 'archer') {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(px, py + s * 0.3, 2, s * 0.4);
  } else if (p.role === 'mason') {
    ctx.fillStyle = '#bbb';
    ctx.fillRect(px + s - 3, py + s * 0.4, 3, 3);
  } else if (p.role === 'farmer') {
    ctx.fillStyle = '#f0d050';
    ctx.fillRect(px, py + s * 0.5, 3, 3);
  } else if (p.role === 'woodcutter') {
    ctx.fillStyle = '#6a4020';
    ctx.fillRect(px + s - 3, py + s * 0.25, 2, s * 0.45);
  }

  if (p.carrying?.wood) { ctx.fillStyle = '#a06830'; ctx.fillRect(px, py + s * 0.45, 3, 3); }
  if (p.carrying?.stone) { ctx.fillStyle = '#999'; ctx.fillRect(px, py + s * 0.45, 3, 3); }
}

function drawWolf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = Math.max(8, size);
  const px = x * TILE - s / 2;
  const py = y * TILE - s + 2;
  ctx.fillStyle = '#0004'; ctx.fillRect(px + 1, py + s - 2, s - 2, 2);
  ctx.fillStyle = '#606068'; ctx.fillRect(px + 1, py + 2, s - 2, s * 0.5);
  ctx.fillStyle = '#505058'; ctx.fillRect(px + s * 0.55, py + 1, s * 0.4, s * 0.35);
  ctx.fillStyle = '#e04040'; ctx.fillRect(px + s * 0.7, py + 2, 2, 2);
}

export function drawMinimap(
  ctx: CanvasRenderingContext2D, w: World, x: number, y: number, size: number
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
      if (t === T.WATER) color = '#2a7ab8';
      else if (t === T.SAND) color = '#f0d090';
      else if (t === T.FOREST) color = '#2a9a38';
      else if (t === T.ROCK) color = '#9a9aa8';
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
