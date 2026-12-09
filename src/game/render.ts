/**
 * Pixelated renderer — finer grid (TILE=32), WorldBox size ratios
 * Units ~1/3–1/4 of a keep tile; soft huts; dense readable detail
 */

import {
  MAP_W, MAP_H, TILE, T,
  type World, type Building, type Person,
} from './types';

const TS = 32; // terrain atlas cell matches TILE for crisp pixels
let tileCanvas: HTMLCanvasElement | null = null;
let tilesReady = false;

function px(c: CanvasRenderingContext2D, col: string, x: number, y: number, w = 1, h = 1): void {
  c.fillStyle = col;
  c.fillRect(x | 0, y | 0, w, h);
}

function blob(c: CanvasRenderingContext2D, col: string, cx: number, cy: number, r: number): void {
  c.fillStyle = col;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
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
    px(c, '#2b8fd4', 0, 0, 32, 32);
    px(c, '#3aa0e0', 4, 6, 8, 3);
    px(c, '#3aa0e0', 18, 16, 10, 3);
    px(c, '#5ab8f0', 12, 22, 6, 2);
    px(c, '#1a70b0', 0, 28, 32, 4);
  });

  // 1 sand
  at(1, () => {
    px(c, '#f2d48a', 0, 0, 32, 32);
    px(c, '#ffe8a8', 6, 8, 6, 3);
    px(c, '#e0c070', 20, 20, 8, 3);
    px(c, '#ffe8a8', 24, 6, 4, 2);
  });

  // 2 grass
  at(2, () => {
    px(c, '#5ec24a', 0, 0, 32, 32);
    px(c, '#6ed25a', 3, 4, 3, 3);
    px(c, '#6ed25a', 16, 10, 3, 3);
    px(c, '#4eb03a', 24, 22, 3, 3);
    px(c, '#7ee06a', 10, 20, 2, 5);
    px(c, '#7ee06a', 28, 6, 2, 4);
    px(c, '#4eb03a', 8, 28, 5, 2);
  });

  // 3 forest floor (trees drawn as props)
  at(3, () => {
    px(c, '#4eb03a', 0, 0, 32, 32);
    px(c, '#5ec24a', 4, 6, 3, 3);
    px(c, '#3e9830', 20, 24, 5, 3);
    px(c, '#6ed25a', 14, 14, 2, 3);
  });

  // 4 rock
  at(4, () => {
    px(c, '#5ec24a', 0, 0, 32, 32);
    px(c, '#a0a0ae', 4, 12, 24, 16);
    px(c, '#b8b8c4', 6, 8, 20, 10);
    px(c, '#787888', 8, 22, 16, 6);
    px(c, '#d0d0d8', 10, 10, 5, 3);
  });

  // 5 farm
  at(5, () => {
    px(c, '#6cbc48', 0, 0, 32, 32);
    for (let row = 0; row < 4; row++) {
      px(c, row % 2 ? '#d4b040' : '#e8c850', 2, 4 + row * 7, 28, 5);
    }
  });

  for (let i = 6; i < 16; i++) {
    at(i, () => px(c, '#5ec24a', 0, 0, 32, 32));
  }

  tilesReady = true;
}

function isInteriorBuilding(kind: string): boolean {
  return kind === 'keep' || kind === 'stockpile' || kind === 'tower' || kind === 'quarry' || kind === 'farm';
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
  if (zoom < 0.9) return 1;
  return 2;
}

/** WorldBox ratio: unit height ~ 10–14px at TILE=32 (much smaller than a tile) */
function charSize(zoom: number): number {
  if (zoom < 0.45) return 6;
  if (zoom < 0.75) return 9;
  if (zoom < 1.2) return 12;
  return 15;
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

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      const src = t === T.FOREST ? 3 : t;
      ctx.drawImage(tileCanvas!, src * TS, 0, TS, TS, x * TILE, y * TILE, TILE, TILE);
    }
  }

  type Item = { y: number; z: number; draw: () => void };
  const list: Item[] = [];

  // Trees as varied soft props
  if (lod >= 1) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (w.terrain[y * MAP_W + x] !== T.FOREST) continue;
        let covered = false;
        for (const b of w.buildings) {
          if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) {
            covered = true;
            break;
          }
        }
        if (covered) continue;
        const seed = (x * 73856093) ^ (y * 19349663);
        const ox = ((seed & 7) - 3) * 0.12;
        const oy = (((seed >> 3) & 7) - 3) * 0.1;
        const variant = (seed >> 6) & 3;
        const scale = 0.9 + ((seed >> 8) & 3) * 0.06;
        list.push({
          y: y + 0.92 + oy,
          z: 0,
          draw: () => drawTree(ctx, (x + 0.5 + ox) * TILE, (y + 0.88 + oy) * TILE, scale, variant, lod),
        });
      }
    }
  } else {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (w.terrain[y * MAP_W + x] !== T.FOREST) continue;
        list.push({
          y: y + 0.5,
          z: 0,
          draw: () => {
            ctx.fillStyle = '#2a9a38';
            ctx.fillRect(x * TILE + 10, y * TILE + 10, 12, 12);
          },
        });
      }
    }
  }

  for (const b of w.buildings) {
    if (b.x + b.w < x0 || b.y + b.h < y0 || b.x > x1 || b.y > y1) continue;
    list.push({ y: b.y + b.h, z: 1, draw: () => drawBuildingProp(ctx, w, b, lod) });
  }

  if (lod >= 1) {
    for (const p of w.people) {
      if (p.hp <= 0) continue;
      if (p.x < x0 - 1 || p.y < y0 - 1 || p.x > x1 + 1 || p.y > y1 + 1) continue;
      if (personInsideBuilding(w, p)) continue;
      list.push({
        y: p.y,
        z: 2,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = p.color;
            const s = Math.max(4, cSize * 0.45);
            ctx.fillRect(p.x * TILE - s / 2, p.y * TILE - s, s, s);
          } else {
            drawPerson(ctx, p, cSize);
          }
        },
      });
    }
    for (const wolf of w.wolves) {
      list.push({
        y: wolf.y,
        z: 2,
        draw: () => {
          if (lod === 1) {
            ctx.fillStyle = '#505058';
            ctx.fillRect(wolf.x * TILE - 3, wolf.y * TILE - 3, 6, 6);
          } else drawWolf(ctx, wolf.x, wolf.y, cSize);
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

  // Banners
  for (const k of w.kingdoms) {
    const bx = (k.keepX + 1.15) * TILE;
    const by = k.keepY * TILE - (lod === 0 ? 4 : 16);
    ctx.fillStyle = '#3a2810';
    ctx.fillRect(bx - 1, by, 3, lod === 0 ? 12 : 20);
    ctx.fillStyle = k.banner;
    ctx.fillRect(bx + 2, by, 8, 6);
    ctx.fillStyle = k.color;
    ctx.fillRect(bx + 2, by + 1, 7, 4);
  }

  if (lod === 2 && w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p && !personInsideBuilding(w, p)) {
      const label = p.name;
      ctx.font = 'bold 11px system-ui,sans-serif';
      const tw = ctx.measureText(label).width;
      const lx = p.x * TILE - tw / 2 - 5;
      const ly = p.y * TILE - cSize - 18;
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

function drawTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  variant: number,
  lod: number
): void {
  const s = TILE * 0.72 * scale;
  ctx.fillStyle = '#6a4020';
  ctx.fillRect(cx - 2 * scale, cy - s * 0.32, 4 * scale, s * 0.38);

  if (lod < 2) {
    blob(ctx, '#2a9a38', cx, cy - s * 0.42, s * 0.4);
    return;
  }

  const r = s * (0.36 + variant * 0.025);
  blob(ctx, '#1a8030', cx - 3, cy - s * 0.38, r * 0.85);
  blob(ctx, '#2a9a38', cx + 3, cy - s * 0.42, r * 0.9);
  blob(ctx, '#38b048', cx, cy - s * 0.52, r);
  blob(ctx, '#48c858', cx + 1, cy - s * 0.48, r * 0.5);
  blob(ctx, 'rgba(180,255,160,0.3)', cx - 1, cy - s * 0.58, r * 0.28);
}

function shade(hex: string, factor: number): string {
  if (!hex.startsWith('#') || hex.length < 7) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

function drawBuildingProp(
  ctx: CanvasRenderingContext2D,
  w: World,
  b: Building,
  lod: 0 | 1 | 2
): void {
  const k = w.kingdoms.find((kk) => kk.id === b.kid);
  const roof = k?.color ?? '#c45a32';
  const wall = '#d4924a';
  const wallHi = '#e8a85a';
  const door = '#5a3a20';
  const px0 = b.x * TILE;
  const py0 = b.y * TILE;
  const bw = b.w * TILE;
  const bh = b.h * TILE;

  if (lod === 0) {
    ctx.fillStyle = b.kind === 'keep' ? roof : wall;
    ctx.fillRect(px0 + 4, py0 + 4, bw - 8, bh - 8);
    return;
  }

  if (b.kind === 'keep' || b.kind === 'banner') {
    // Soft shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(px0 + 4, py0 + bh - 4, bw - 4, 5);

    // Walls with more pixel detail
    ctx.fillStyle = wall;
    ctx.fillRect(px0 + 4, py0 + bh * 0.38, bw - 8, bh * 0.58);
    ctx.fillStyle = wallHi;
    ctx.fillRect(px0 + 4, py0 + bh * 0.38, bw - 8, 5);
    // Wall edge lines
    ctx.fillStyle = '#c07a3a';
    ctx.fillRect(px0 + 4, py0 + bh * 0.38, 2, bh * 0.58);
    ctx.fillRect(px0 + bw - 6, py0 + bh * 0.38, 2, bh * 0.58);

    // Roof
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(px0 + 1, py0 + bh * 0.4);
    ctx.lineTo(px0 + bw / 2, py0 + 2);
    ctx.lineTo(px0 + bw - 1, py0 + bh * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade(roof, 1.18);
    ctx.beginPath();
    ctx.moveTo(px0 + 6, py0 + bh * 0.38);
    ctx.lineTo(px0 + bw / 2, py0 + 6);
    ctx.lineTo(px0 + bw * 0.52, py0 + bh * 0.38);
    ctx.closePath();
    ctx.fill();
    // Roof ridge
    ctx.fillStyle = shade(roof, 0.75);
    ctx.fillRect(px0 + bw / 2 - 1, py0 + 4, 2, bh * 0.34);

    // Door with frame
    const dw = Math.max(6, bw * 0.2);
    ctx.fillStyle = '#3a2810';
    ctx.fillRect(px0 + bw / 2 - dw / 2 - 1, py0 + bh * 0.58, dw + 2, bh * 0.38);
    ctx.fillStyle = door;
    ctx.fillRect(px0 + bw / 2 - dw / 2, py0 + bh * 0.6, dw, bh * 0.35);

    if (lod === 2) {
      // Windows with panes
      ctx.fillStyle = '#3a5a70';
      ctx.fillRect(px0 + 8, py0 + bh * 0.48, 7, 7);
      ctx.fillRect(px0 + bw - 15, py0 + bh * 0.48, 7, 7);
      ctx.fillStyle = '#80e0ff';
      ctx.fillRect(px0 + 9, py0 + bh * 0.49, 5, 5);
      ctx.fillRect(px0 + bw - 14, py0 + bh * 0.49, 5, 5);
      ctx.fillStyle = '#5a7a90';
      ctx.fillRect(px0 + 11, py0 + bh * 0.49, 1, 5);
      ctx.fillRect(px0 + 9, py0 + bh * 0.51, 5, 1);

      // Chimney
      ctx.fillStyle = '#787888';
      ctx.fillRect(px0 + bw * 0.72, py0 + 3, 5, 12);
      ctx.fillStyle = '#9090a0';
      ctx.fillRect(px0 + bw * 0.72 - 1, py0 + 2, 7, 3);
    }
  } else if (b.kind === 'farm') {
    for (let row = 0; row < b.h; row++) {
      ctx.fillStyle = '#e8c850';
      ctx.fillRect(px0 + 2, py0 + row * TILE + 6, bw - 4, 6);
      ctx.fillStyle = '#d4b040';
      ctx.fillRect(px0 + 2, py0 + row * TILE + 14, bw - 4, 5);
      ctx.fillStyle = '#f8e070';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(px0 + 6 + i * 8, py0 + row * TILE + 8, 2, 2);
      }
    }
  } else if (b.kind === 'palisade') {
    for (let i = 0; i < Math.ceil(bw / 7); i++) {
      const sx = px0 + i * 7 + 1;
      ctx.fillStyle = '#8a5828';
      ctx.fillRect(sx, py0 + 6, 5, bh - 6);
      ctx.fillStyle = '#c48840';
      ctx.fillRect(sx, py0 + 2, 5, 7);
      ctx.fillStyle = '#e0a050';
      ctx.fillRect(sx + 1, py0 + 2, 3, 3);
    }
  } else if (b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower') {
    ctx.fillStyle = '#888898';
    ctx.fillRect(px0 + 2, py0 + 5, bw - 4, bh - 5);
    ctx.fillStyle = '#a8a8b4';
    ctx.fillRect(px0 + 2, py0 + 5, bw - 4, 6);
    // brick lines
    if (lod === 2) {
      ctx.fillStyle = '#707080';
      for (let ly = 12; ly < bh - 4; ly += 8) {
        ctx.fillRect(px0 + 3, py0 + ly, bw - 6, 1);
      }
    }
    if (b.kind === 'gate') {
      ctx.fillStyle = '#2a4a1a';
      ctx.fillRect(px0 + bw * 0.22, py0 + 10, bw * 0.56, bh - 10);
      ctx.fillStyle = '#3a5a2a';
      ctx.fillRect(px0 + bw * 0.28, py0 + 14, bw * 0.44, bh - 16);
    }
    if (b.kind === 'tower' && lod === 2) {
      ctx.fillStyle = '#606070';
      ctx.fillRect(px0 + 3, py0, 5, 8);
      ctx.fillRect(px0 + bw - 8, py0, 5, 8);
      ctx.fillRect(px0 + bw / 2 - 2, py0, 4, 6);
      ctx.fillStyle = '#80e0ff';
      ctx.fillRect(px0 + bw / 2 - 3, py0 + 12, 6, 5);
    }
  } else if (b.kind === 'stockpile') {
    ctx.fillStyle = '#e0b040';
    ctx.fillRect(px0 + 3, py0 + bh * 0.42, bw * 0.38, bh * 0.5);
    ctx.fillStyle = '#f0c850';
    ctx.fillRect(px0 + 3, py0 + bh * 0.42, bw * 0.38, 4);
    ctx.fillStyle = '#9898a0';
    ctx.fillRect(px0 + bw * 0.48, py0 + bh * 0.48, bw * 0.42, bh * 0.44);
    ctx.fillStyle = '#a06830';
    ctx.fillRect(px0 + 6, py0 + bh * 0.22, bw - 12, bh * 0.28);
  } else if (b.kind === 'quarry') {
    ctx.fillStyle = '#909098';
    ctx.fillRect(px0 + 3, py0 + 10, bw - 6, bh - 10);
    ctx.fillStyle = '#b0b0b8';
    ctx.fillRect(px0 + 5, py0 + 6, bw - 10, 8);
  } else if (b.kind === 'ram') {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(px0 + 3, py0 + bh * 0.48, bw - 6, bh * 0.38);
    ctx.fillStyle = '#704818';
    ctx.fillRect(px0, py0 + bh * 0.58, 8, 8);
  } else if (b.kind === 'catapult') {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(px0 + 3, py0 + bh * 0.55, bw - 6, 7);
    ctx.fillStyle = '#704818';
    ctx.fillRect(px0 + bw / 2 - 3, py0 + 6, 6, bh * 0.55);
  } else {
    // small hut
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(px0 + 3, py0 + bh - 3, bw - 3, 4);
    ctx.fillStyle = wall;
    ctx.fillRect(px0 + 3, py0 + bh * 0.4, bw - 6, bh * 0.55);
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(px0 + 1, py0 + bh * 0.42);
    ctx.lineTo(px0 + bw / 2, py0 + 2);
    ctx.lineTo(px0 + bw - 1, py0 + bh * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = door;
    ctx.fillRect(px0 + bw / 2 - 3, py0 + bh * 0.62, 6, bh * 0.3);
  }

  if (lod === 2) {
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
}

/**
 * WorldBox-like unit: tiny, high-contrast, head/body/legs/shadow/prop
 * Footprint stays small vs TILE=32 buildings
 */
function drawPerson(ctx: CanvasRenderingContext2D, p: Person, size: number): void {
  const s = size;
  const cx = p.x * TILE;
  const cy = p.y * TILE;
  const military = p.role === 'spear' || p.role === 'archer' || p.role === 'rammer';

  // Soft oval shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, s * 0.32, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (thin)
  ctx.fillStyle = '#2a2420';
  ctx.fillRect(cx - s * 0.14, cy - s * 0.12, Math.max(1, s * 0.1), s * 0.18);
  ctx.fillRect(cx + s * 0.04, cy - s * 0.12, Math.max(1, s * 0.1), s * 0.18);

  // Body
  if (military) {
    ctx.fillStyle = '#6a6a78';
    ctx.fillRect(cx - s * 0.18, cy - s * 0.48, s * 0.36, s * 0.36);
    // kingdom sash
    ctx.fillStyle = p.color;
    ctx.fillRect(cx - s * 0.18, cy - s * 0.36, s * 0.36, Math.max(1, s * 0.07));
    // shoulder pads
    ctx.fillStyle = '#8a8a98';
    ctx.fillRect(cx - s * 0.2, cy - s * 0.48, s * 0.08, s * 0.1);
    ctx.fillRect(cx + s * 0.12, cy - s * 0.48, s * 0.08, s * 0.1);
  } else {
    ctx.fillStyle = p.color;
    ctx.fillRect(cx - s * 0.16, cy - s * 0.46, s * 0.32, s * 0.34);
  }

  // Head (skin)
  ctx.fillStyle = '#f0d0b0';
  const hw = s * 0.28;
  ctx.fillRect(cx - hw / 2, cy - s * 0.72, hw, s * 0.26);

  // Eyes (tiny when large enough)
  if (s >= 11) {
    ctx.fillStyle = '#2a2020';
    ctx.fillRect(cx - s * 0.08, cy - s * 0.62, 1, 1);
    ctx.fillRect(cx + s * 0.04, cy - s * 0.62, 1, 1);
  }

  // Hair or helmet
  if (military) {
    ctx.fillStyle = '#8a8a98';
    ctx.fillRect(cx - hw / 2 - 1, cy - s * 0.76, hw + 2, s * 0.12);
    ctx.fillStyle = '#5a5a68';
    ctx.fillRect(cx - s * 0.06, cy - s * 0.66, s * 0.12, s * 0.05);
  } else {
    ctx.fillStyle = '#4a3020';
    ctx.fillRect(cx - hw / 2, cy - s * 0.76, hw, s * 0.1);
  }

  // Role prop
  if (p.role === 'spear') {
    ctx.fillStyle = '#c8c8d0';
    ctx.fillRect(cx + s * 0.16, cy - s * 0.8, 2, s * 0.65);
    ctx.fillStyle = '#a0a0a8';
    ctx.fillRect(cx + s * 0.14, cy - s * 0.8, 4, 2);
  } else if (p.role === 'archer') {
    ctx.fillStyle = '#8a5828';
    ctx.fillRect(cx - s * 0.24, cy - s * 0.45, 2, s * 0.3);
    ctx.fillStyle = '#c8c8d0';
    ctx.fillRect(cx - s * 0.22, cy - s * 0.5, 1, s * 0.08);
  } else if (p.role === 'mason') {
    ctx.fillStyle = '#b0b0b8';
    ctx.fillRect(cx + s * 0.14, cy - s * 0.32, 3, 3);
  } else if (p.role === 'farmer') {
    ctx.fillStyle = '#e8c040';
    ctx.fillRect(cx - s * 0.26, cy - s * 0.28, 3, 3);
  } else if (p.role === 'woodcutter') {
    ctx.fillStyle = '#5a3820';
    ctx.fillRect(cx + s * 0.16, cy - s * 0.5, 2, s * 0.35);
  }

  if (p.carrying?.wood) {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(cx - s * 0.26, cy - s * 0.32, 3, 3);
  }
  if (p.carrying?.stone) {
    ctx.fillStyle = '#909098';
    ctx.fillRect(cx - s * 0.26, cy - s * 0.32, 3, 3);
  }
}

function drawWolf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = Math.max(7, size * 0.85);
  const cx = x * TILE;
  const cy = y * TILE;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, s * 0.38, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a5a62';
  ctx.fillRect(cx - s * 0.32, cy - s * 0.3, s * 0.64, s * 0.36);
  ctx.fillStyle = '#4a4a52';
  ctx.fillRect(cx + s * 0.12, cy - s * 0.4, s * 0.32, s * 0.28);
  ctx.fillStyle = '#e04040';
  ctx.fillRect(cx + s * 0.32, cy - s * 0.32, 2, 2);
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
      let color = '#5ec24a';
      if (t === T.WATER) color = '#2b8fd4';
      else if (t === T.SAND) color = '#f2d48a';
      else if (t === T.FOREST) color = '#2a9a38';
      else if (t === T.ROCK) color = '#a0a0ae';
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
