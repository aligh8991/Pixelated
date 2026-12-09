/**
 * Pixelated renderer — custom art following WorldBox visual rules
 * (soft huts, kingdom roofs, round trees, tiny high-contrast units)
 */

import {
  MAP_W, MAP_H, TILE, T,
  type World, type Building, type Person,
} from './types';

const TS = 16;
let tileCanvas: HTMLCanvasElement | null = null;
let tilesReady = false;

function px(c: CanvasRenderingContext2D, col: string, x: number, y: number, w = 1, h = 1): void {
  c.fillStyle = col;
  c.fillRect(x | 0, y | 0, w, h);
}

/** Round-ish blob helper for soft WorldBox shapes */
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

  // 0 water — bright saturated
  at(0, () => {
    px(c, '#2b8fd4', 0, 0, 16, 16);
    px(c, '#3aa0e0', 2, 3, 4, 2);
    px(c, '#3aa0e0', 9, 8, 5, 2);
    px(c, '#5ab8f0', 6, 11, 3, 1);
    px(c, '#1a70b0', 0, 14, 16, 2);
  });

  // 1 sand
  at(1, () => {
    px(c, '#f2d48a', 0, 0, 16, 16);
    px(c, '#ffe8a8', 3, 4, 3, 2);
    px(c, '#e0c070', 10, 10, 4, 2);
    px(c, '#ffe8a8', 12, 3, 2, 1);
  });

  // 2 grass — vivid, slight variation dots
  at(2, () => {
    px(c, '#5ec24a', 0, 0, 16, 16);
    px(c, '#6ed25a', 1, 2, 2, 2);
    px(c, '#6ed25a', 8, 5, 2, 2);
    px(c, '#4eb03a', 12, 11, 2, 2);
    px(c, '#7ee06a', 5, 10, 1, 3);
    px(c, '#7ee06a', 14, 3, 1, 2);
    px(c, '#4eb03a', 4, 14, 3, 1);
  });

  // 3 forest floor only (tree drawn as prop later for variation)
  at(3, () => {
    px(c, '#4eb03a', 0, 0, 16, 16);
    px(c, '#5ec24a', 2, 3, 2, 2);
    px(c, '#3e9830', 10, 12, 3, 2);
    px(c, '#6ed25a', 7, 7, 1, 2);
  });

  // 4 rock
  at(4, () => {
    px(c, '#5ec24a', 0, 0, 16, 16);
    px(c, '#a0a0ae', 2, 6, 12, 8);
    px(c, '#b8b8c4', 3, 4, 10, 5);
    px(c, '#787888', 4, 11, 8, 3);
    px(c, '#d0d0d8', 5, 5, 3, 2);
    px(c, '#606070', 8, 8, 2, 2);
  });

  // 5 farm rows
  at(5, () => {
    px(c, '#6cbc48', 0, 0, 16, 16);
    px(c, '#e8c850', 1, 2, 14, 3);
    px(c, '#d4b040', 1, 6, 14, 3);
    px(c, '#e8c850', 1, 10, 14, 3);
    px(c, '#f8e070', 2, 3, 2, 1);
    px(c, '#f8e070', 8, 7, 2, 1);
    px(c, '#c4a030', 1, 14, 14, 1);
  });

  // 6 keep / house base (overdrawn with better prop)
  at(6, () => {
    px(c, '#5ec24a', 0, 0, 16, 16);
  });

  // 7–15 placeholders (buildings drawn as props)
  for (let i = 7; i < 16; i++) {
    at(i, () => {
      px(c, '#5ec24a', 0, 0, 16, 16);
    });
  }

  tilesReady = true;
}

function isInteriorBuilding(kind: string): boolean {
  return kind === 'keep' || kind === 'stockpile' || kind === 'tower' || kind === 'quarry' || kind === 'farm';
}

export function personInsideBuilding(w: World, p: Person): Building | null {
  const px0 = p.x, py0 = p.y;
  for (const b of w.buildings) {
    if (!b.done && b.kind !== 'farm') continue;
    if (!isInteriorBuilding(b.kind)) continue;
    if (px0 >= b.x && py0 >= b.y && px0 < b.x + b.w && py0 < b.y + b.h) return b;
  }
  return null;
}

function lodLevel(zoom: number): 0 | 1 | 2 {
  if (zoom < 0.65) return 0;
  if (zoom < 1.3) return 1;
  return 2;
}

function charSize(zoom: number): number {
  if (zoom < 0.65) return 5;
  if (zoom < 1.15) return 8;
  if (zoom < 2) return 11;
  return 14;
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

  const margin = 3;
  const x0 = Math.max(0, Math.floor(cam.x - canvasW / (2 * zoom * TILE)) - margin);
  const y0 = Math.max(0, Math.floor(cam.y - canvasH / (2 * zoom * TILE)) - margin);
  const x1 = Math.min(MAP_W, Math.ceil(cam.x + canvasW / (2 * zoom * TILE)) + margin);
  const y1 = Math.min(MAP_H, Math.ceil(cam.y + canvasH / (2 * zoom * TILE)) + margin);

  // Terrain
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      const src = t === T.FOREST ? 3 : t; // forest floor; tree drawn as prop
      ctx.drawImage(tileCanvas!, src * TS, 0, TS, TS, x * TILE, y * TILE, TILE, TILE);
    }
  }

  type Item = { y: number; z: number; draw: () => void };
  const list: Item[] = [];

  // Trees as varied props (break grid)
  if (lod >= 1) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (w.terrain[y * MAP_W + x] !== T.FOREST) continue;
        // Skip if a building covers this tile
        let covered = false;
        for (const b of w.buildings) {
          if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) {
            covered = true;
            break;
          }
        }
        if (covered) continue;

        const seed = (x * 73856093) ^ (y * 19349663);
        const ox = ((seed & 7) - 3) * 0.15;
        const oy = (((seed >> 3) & 7) - 3) * 0.12;
        const variant = (seed >> 6) & 3;
        const scale = 0.85 + ((seed >> 8) & 3) * 0.08;
        list.push({
          y: y + 0.9 + oy,
          z: 0,
          draw: () => drawTree(ctx, (x + 0.5 + ox) * TILE, (y + 0.85 + oy) * TILE, scale, variant, lod),
        });
      }
    }
  } else {
    // Far LOD: simple green dots for forest
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (w.terrain[y * MAP_W + x] !== T.FOREST) continue;
        list.push({
          y: y + 0.5,
          z: 0,
          draw: () => {
            ctx.fillStyle = '#2a9a38';
            ctx.fillRect(x * TILE + 4, y * TILE + 4, 8, 8);
          },
        });
      }
    }
  }

  // Buildings
  for (const b of w.buildings) {
    if (b.x + b.w < x0 || b.y + b.h < y0 || b.x > x1 || b.y > y1) continue;
    const footY = b.y + b.h;
    list.push({
      y: footY,
      z: 1,
      draw: () => drawBuildingProp(ctx, w, b, lod),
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
          if (lod === 1) {
            ctx.fillStyle = p.color;
            const s = cSize * 0.55;
            ctx.fillRect(p.x * TILE - s / 2, p.y * TILE - s / 2, s, s);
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
            ctx.fillRect(wolf.x * TILE - 2, wolf.y * TILE - 2, 4, 4);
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
          const s = proj.kind === 'boulder' ? 4 : 2;
          ctx.fillRect(proj.x * TILE - s / 2, proj.y * TILE - s / 2, s, s);
        },
      });
    }
  }

  list.sort((a, b) => (a.y - b.y) || (a.z - b.z));
  for (const item of list) item.draw();

  // Kingdom banners on keeps
  for (const k of w.kingdoms) {
    const bx = (k.keepX + 1.1) * TILE;
    const by = k.keepY * TILE - (lod === 0 ? 2 : 10);
    ctx.fillStyle = '#3a2810';
    ctx.fillRect(bx - 1, by, 2, lod === 0 ? 8 : 14);
    ctx.fillStyle = k.banner;
    ctx.fillRect(bx + 1, by, 6, 5);
    ctx.fillStyle = k.color;
    ctx.fillRect(bx + 1, by + 1, 5, 3);
  }

  // Selected unit nameplate
  if (lod === 2 && w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p && !personInsideBuilding(w, p)) {
      const label = p.name;
      ctx.font = 'bold 10px system-ui,sans-serif';
      const tw = ctx.measureText(label).width;
      const lx = p.x * TILE - tw / 2 - 4;
      const ly = p.y * TILE - cSize - 16;
      ctx.fillStyle = '#1a2430ee';
      ctx.fillRect(lx, ly, tw + 8, 13);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx, ly, tw + 8, 13);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, lx + 4, ly + 10);
    }
  }

  ctx.restore();
}

/** Soft WorldBox-like tree: round multi-tone canopy + trunk */
function drawTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  variant: number,
  lod: number
): void {
  const s = 16 * scale;
  // Trunk
  ctx.fillStyle = '#6a4020';
  ctx.fillRect(cx - 1.5 * scale, cy - s * 0.35, 3 * scale, s * 0.4);

  if (lod < 2) {
    ctx.fillStyle = '#2a9a38';
    blob(ctx, '#2a9a38', cx, cy - s * 0.45, s * 0.42);
    return;
  }

  // Multi-layer soft canopy
  const greens = ['#1a8030', '#2a9a38', '#38b048', '#48c858'];
  const r = s * (0.38 + variant * 0.03);
  blob(ctx, greens[0], cx - 2, cy - s * 0.4, r * 0.85);
  blob(ctx, greens[1], cx + 2, cy - s * 0.45, r * 0.9);
  blob(ctx, greens[2], cx, cy - s * 0.55, r);
  blob(ctx, greens[3], cx + 1, cy - s * 0.5, r * 0.55);
  // Highlight
  ctx.fillStyle = 'rgba(180,255,160,0.35)';
  blob(ctx, 'rgba(180,255,160,0.35)', cx - 1, cy - s * 0.6, r * 0.3);
}

/** Soft hut / keep / wall props */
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
    ctx.fillRect(px0 + 2, py0 + 2, bw - 4, bh - 4);
    return;
  }

  if (b.kind === 'keep' || b.kind === 'banner') {
    // Soft multi-tile hall / keep
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(px0 + 2, py0 + bh - 3, bw - 2, 4);

    // Walls
    ctx.fillStyle = wall;
    ctx.fillRect(px0 + 2, py0 + bh * 0.4, bw - 4, bh * 0.55);
    ctx.fillStyle = wallHi;
    ctx.fillRect(px0 + 2, py0 + bh * 0.4, bw - 4, 4);

    // Roof — kingdom color, soft triangle-ish
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(px0, py0 + bh * 0.42);
    ctx.lineTo(px0 + bw / 2, py0 + 2);
    ctx.lineTo(px0 + bw, py0 + bh * 0.42);
    ctx.closePath();
    ctx.fill();
    // Roof highlight
    ctx.fillStyle = shade(roof, 1.15);
    ctx.beginPath();
    ctx.moveTo(px0 + 3, py0 + bh * 0.4);
    ctx.lineTo(px0 + bw / 2, py0 + 5);
    ctx.lineTo(px0 + bw * 0.55, py0 + bh * 0.4);
    ctx.closePath();
    ctx.fill();

    // Door
    ctx.fillStyle = door;
    const dw = Math.max(4, bw * 0.22);
    ctx.fillRect(px0 + bw / 2 - dw / 2, py0 + bh * 0.62, dw, bh * 0.32);

    // Windows
    if (lod === 2 && bw >= 20) {
      ctx.fillStyle = '#80e0ff';
      ctx.fillRect(px0 + 5, py0 + bh * 0.52, 3, 3);
      ctx.fillRect(px0 + bw - 8, py0 + bh * 0.52, 3, 3);
    }

    // Chimney
    if (lod === 2) {
      ctx.fillStyle = '#888';
      ctx.fillRect(px0 + bw * 0.7, py0 + 4, 3, 8);
    }
  } else if (b.kind === 'farm') {
    ctx.fillStyle = '#e8c850';
    for (let row = 0; row < b.h; row++) {
      ctx.fillRect(px0 + 1, py0 + row * TILE + 3, bw - 2, 4);
      ctx.fillStyle = '#d4b040';
      ctx.fillRect(px0 + 1, py0 + row * TILE + 8, bw - 2, 3);
      ctx.fillStyle = '#e8c850';
    }
  } else if (b.kind === 'palisade') {
    // Wood stakes
    ctx.fillStyle = '#a06830';
    for (let i = 0; i < b.w * 2; i++) {
      const sx = px0 + i * 8 + 2;
      ctx.fillRect(sx, py0 + 4, 4, bh - 4);
      ctx.fillStyle = '#c48840';
      ctx.fillRect(sx, py0 + 2, 4, 5);
      ctx.fillStyle = '#a06830';
    }
  } else if (b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower') {
    ctx.fillStyle = '#9090a0';
    ctx.fillRect(px0 + 1, py0 + 3, bw - 2, bh - 3);
    ctx.fillStyle = '#b0b0b8';
    ctx.fillRect(px0 + 1, py0 + 3, bw - 2, 4);
    if (b.kind === 'gate') {
      ctx.fillStyle = '#3a5a2a';
      ctx.fillRect(px0 + bw * 0.25, py0 + 6, bw * 0.5, bh - 6);
    }
    if (b.kind === 'tower' && lod === 2) {
      ctx.fillStyle = '#707080';
      ctx.fillRect(px0 + 2, py0, 3, 5);
      ctx.fillRect(px0 + bw - 5, py0, 3, 5);
      ctx.fillStyle = '#80e0ff';
      ctx.fillRect(px0 + bw / 2 - 2, py0 + 8, 4, 3);
    }
  } else if (b.kind === 'stockpile') {
    ctx.fillStyle = '#e0b040';
    ctx.fillRect(px0 + 2, py0 + bh * 0.45, bw * 0.4, bh * 0.45);
    ctx.fillStyle = '#a0a0a8';
    ctx.fillRect(px0 + bw * 0.5, py0 + bh * 0.5, bw * 0.4, bh * 0.4);
    ctx.fillStyle = '#a06830';
    ctx.fillRect(px0 + 4, py0 + bh * 0.25, bw - 8, bh * 0.25);
  } else if (b.kind === 'quarry') {
    ctx.fillStyle = '#909098';
    ctx.fillRect(px0 + 2, py0 + 6, bw - 4, bh - 6);
    ctx.fillStyle = '#b0b0b8';
    ctx.fillRect(px0 + 3, py0 + 4, bw - 6, 5);
  } else if (b.kind === 'ram') {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(px0 + 2, py0 + bh * 0.5, bw - 4, bh * 0.35);
    ctx.fillStyle = '#704818';
    ctx.fillRect(px0, py0 + bh * 0.6, 5, 5);
  } else if (b.kind === 'catapult') {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(px0 + 2, py0 + bh * 0.55, bw - 4, 5);
    ctx.fillStyle = '#704818';
    ctx.fillRect(px0 + bw / 2 - 2, py0 + 4, 4, bh * 0.55);
  } else {
    // Generic small hut (houses if any)
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(px0 + 2, py0 + bh - 2, bw - 2, 3);
    ctx.fillStyle = wall;
    ctx.fillRect(px0 + 2, py0 + bh * 0.4, bw - 4, bh * 0.55);
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(px0, py0 + bh * 0.42);
    ctx.lineTo(px0 + bw / 2, py0 + 2);
    ctx.lineTo(px0 + bw, py0 + bh * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = door;
    ctx.fillRect(px0 + bw / 2 - 2, py0 + bh * 0.65, 4, bh * 0.28);
  }

  // Progress / HP bars
  if (lod === 2) {
    if (!b.done) {
      ctx.fillStyle = '#0008';
      ctx.fillRect(px0, py0 - 3, bw, 2);
      ctx.fillStyle = '#e8c04a';
      ctx.fillRect(px0, py0 - 3, bw * b.progress, 2);
    } else if (b.hp < b.maxHp) {
      ctx.fillStyle = '#0008';
      ctx.fillRect(px0, py0 - 3, bw, 2);
      ctx.fillStyle = b.hp < b.maxHp * 0.4 ? '#c44' : '#4c4';
      ctx.fillRect(px0, py0 - 3, bw * (b.hp / b.maxHp), 2);
    }
  }
}

function shade(hex: string, factor: number): string {
  if (!hex.startsWith('#') || hex.length < 7) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

/** Tiny high-contrast unit: head + body + legs + shadow + prop */
function drawPerson(ctx: CanvasRenderingContext2D, p: Person, size: number): void {
  const s = size;
  const cx = p.x * TILE;
  const cy = p.y * TILE;
  const military = p.role === 'spear' || p.role === 'archer' || p.role === 'rammer';

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, s * 0.35, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#3a3028';
  ctx.fillRect(cx - s * 0.18, cy - s * 0.15, s * 0.12, s * 0.2);
  ctx.fillRect(cx + s * 0.06, cy - s * 0.15, s * 0.12, s * 0.2);

  // Body (kingdom color)
  if (military) {
    ctx.fillStyle = '#707080'; // armor
    ctx.fillRect(cx - s * 0.22, cy - s * 0.55, s * 0.44, s * 0.4);
    ctx.fillStyle = p.color; // sash
    ctx.fillRect(cx - s * 0.22, cy - s * 0.4, s * 0.44, s * 0.08);
  } else {
    ctx.fillStyle = p.color;
    ctx.fillRect(cx - s * 0.2, cy - s * 0.52, s * 0.4, s * 0.38);
  }

  // Head
  ctx.fillStyle = '#f0d0b0';
  ctx.fillRect(cx - s * 0.16, cy - s * 0.78, s * 0.32, s * 0.28);

  // Hair / helmet
  if (military) {
    ctx.fillStyle = '#9090a0';
    ctx.fillRect(cx - s * 0.18, cy - s * 0.82, s * 0.36, s * 0.14);
    ctx.fillStyle = '#606070';
    ctx.fillRect(cx - s * 0.12, cy - s * 0.7, s * 0.24, s * 0.06);
  } else {
    ctx.fillStyle = '#5a3a20';
    ctx.fillRect(cx - s * 0.16, cy - s * 0.82, s * 0.32, s * 0.1);
  }

  // Props
  if (p.role === 'spear') {
    ctx.fillStyle = '#ddd';
    ctx.fillRect(cx + s * 0.2, cy - s * 0.85, 2, s * 0.7);
  } else if (p.role === 'archer') {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(cx - s * 0.28, cy - s * 0.5, 2, s * 0.35);
  } else if (p.role === 'mason') {
    ctx.fillStyle = '#bbb';
    ctx.fillRect(cx + s * 0.18, cy - s * 0.35, 3, 3);
  } else if (p.role === 'farmer') {
    ctx.fillStyle = '#f0d050';
    ctx.fillRect(cx - s * 0.3, cy - s * 0.3, 3, 3);
  } else if (p.role === 'woodcutter') {
    ctx.fillStyle = '#6a4020';
    ctx.fillRect(cx + s * 0.2, cy - s * 0.55, 2, s * 0.4);
  }

  if (p.carrying?.wood) {
    ctx.fillStyle = '#a06830';
    ctx.fillRect(cx - s * 0.3, cy - s * 0.35, 3, 3);
  }
  if (p.carrying?.stone) {
    ctx.fillStyle = '#999';
    ctx.fillRect(cx - s * 0.3, cy - s * 0.35, 3, 3);
  }
}

function drawWolf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = Math.max(7, size * 0.9);
  const cx = x * TILE;
  const cy = y * TILE;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, s * 0.4, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#606068';
  ctx.fillRect(cx - s * 0.35, cy - s * 0.35, s * 0.7, s * 0.4);
  ctx.fillStyle = '#505058';
  ctx.fillRect(cx + s * 0.15, cy - s * 0.45, s * 0.35, s * 0.3);
  ctx.fillStyle = '#e04040';
  ctx.fillRect(cx + s * 0.35, cy - s * 0.35, 2, 2);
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
