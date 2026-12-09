/**
 * Pixelated renderer — uses approved sprite sheets + procedural fallback
 */

import {
  MAP_W, MAP_H, TILE, T,
  type World, type Building, type Person,
} from './types';
import {
  drawSprite, roleToSprite, buildingToSprite, treeSprite, spritesReady,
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
    px(c, '#2b8fd4', 0, 0, 32, 32);
    px(c, '#3aa0e0', 4, 6, 8, 3);
    px(c, '#3aa0e0', 18, 16, 10, 3);
    px(c, '#1a70b0', 0, 28, 32, 4);
  });
  at(1, () => {
    px(c, '#f2d48a', 0, 0, 32, 32);
    px(c, '#ffe8a8', 6, 8, 6, 3);
  });
  at(2, () => {
    px(c, '#5ec24a', 0, 0, 32, 32);
    px(c, '#6ed25a', 3, 4, 3, 3);
    px(c, '#6ed25a', 16, 10, 3, 3);
    px(c, '#4eb03a', 24, 22, 3, 3);
  });
  at(3, () => {
    px(c, '#4eb03a', 0, 0, 32, 32);
  });
  at(4, () => {
    px(c, '#5ec24a', 0, 0, 32, 32);
    px(c, '#a0a0ae', 4, 12, 24, 16);
    px(c, '#b8b8c4', 6, 8, 20, 10);
  });
  at(5, () => {
    px(c, '#6cbc48', 0, 0, 32, 32);
    for (let row = 0; row < 4; row++) {
      px(c, row % 2 ? '#d4b040' : '#e8c850', 2, 4 + row * 7, 28, 5);
    }
  });
  for (let i = 6; i < 16; i++) at(i, () => px(c, '#5ec24a', 0, 0, 32, 32));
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

function charSize(zoom: number): number {
  // Sprite units: keep small vs buildings (WorldBox ratio)
  if (zoom < 0.45) return 14;
  if (zoom < 0.75) return 20;
  if (zoom < 1.2) return 28;
  return 36;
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
  const useSprites = spritesReady();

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
        const ox = ((seed & 7) - 3) * 0.12;
        const oy = (((seed >> 3) & 7) - 3) * 0.1;
        const variant = (seed >> 6) & 7;
        const scale = 0.85 + ((seed >> 8) & 3) * 0.08;
        list.push({
          y: y + 0.95 + oy,
          z: 0,
          draw: () => {
            const cx = (x + 0.5 + ox) * TILE;
            const cy = (y + 0.95 + oy) * TILE;
            const th = TILE * 1.15 * scale;
            if (useSprites && drawSprite(ctx, treeSprite(variant), cx, cy, th)) return;
            // fallback blob tree
            ctx.fillStyle = '#6a4020';
            ctx.fillRect(cx - 2, cy - th * 0.3, 4, th * 0.3);
            ctx.fillStyle = '#2a9a38';
            ctx.beginPath();
            ctx.arc(cx, cy - th * 0.45, th * 0.35, 0, Math.PI * 2);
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
          if (lod === 1) {
            // mid LOD: small colored dot / mini sprite
            if (useSprites && drawSprite(ctx, roleToSprite(p.role), cx, cy, cSize * 0.7)) return;
            ctx.fillStyle = p.color;
            ctx.fillRect(cx - 3, cy - 6, 6, 6);
            return;
          }
          if (useSprites && drawSprite(ctx, roleToSprite(p.role), cx, cy, cSize)) {
            // kingdom color sash overlay
            ctx.fillStyle = p.color;
            ctx.globalAlpha = 0.55;
            ctx.fillRect(cx - cSize * 0.12, cy - cSize * 0.45, cSize * 0.24, cSize * 0.08);
            ctx.globalAlpha = 1;
            return;
          }
          // procedural fallback
          drawPersonFallback(ctx, p, cSize);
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
          ctx.fillStyle = 'rgba(0,0,0,0.2)';
          ctx.beginPath();
          ctx.ellipse(cx, cy + 1, 6, 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5a5a62';
          ctx.fillRect(cx - 7, cy - 6, 14, 8);
          ctx.fillStyle = '#4a4a52';
          ctx.fillRect(cx + 3, cy - 9, 7, 6);
          ctx.fillStyle = '#e04040';
          ctx.fillRect(cx + 7, cy - 7, 2, 2);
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

  // Kingdom banners
  for (const k of w.kingdoms) {
    const bx = (k.keepX + 1.2) * TILE;
    const by = (k.keepY + 0.15) * TILE;
    if (useSprites && drawSprite(ctx, 'banner', bx, by, TILE * 0.7)) {
      // tint flag with kingdom color
      ctx.fillStyle = k.color;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(bx - 6, by - TILE * 0.55, 14, 12);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#3a2810';
      ctx.fillRect(bx - 1, by - 20, 3, 20);
      ctx.fillStyle = k.banner;
      ctx.fillRect(bx + 2, by - 20, 8, 6);
      ctx.fillStyle = k.color;
      ctx.fillRect(bx + 2, by - 19, 7, 4);
    }
  }

  if (lod === 2 && w.selected.type === 'person') {
    const p = w.people.find((pp) => pp.id === w.selected.id);
    if (p && !personInsideBuilding(w, p)) {
      const label = p.name;
      ctx.font = 'bold 11px system-ui,sans-serif';
      const tw = ctx.measureText(label).width;
      const lx = p.x * TILE - tw / 2 - 5;
      const ly = p.y * TILE - cSize - 12;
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

  if (lod === 0) {
    const k = w.kingdoms.find((kk) => kk.id === b.kid);
    ctx.fillStyle = k?.color ?? '#c45a32';
    ctx.fillRect(px0 + 4, py0 + 4, bw - 8, bh - 8);
    return;
  }

  const key = buildingToSprite(b.kind);
  // Scale sprite to cover building footprint height with a bit of overhang
  let targetH = Math.max(bh * 1.15, TILE * 1.1);
  if (b.kind === 'keep' || b.kind === 'banner') targetH = Math.max(bh * 1.35, TILE * 2.2);
  if (b.kind === 'palisade') targetH = bh * 1.05;
  if (b.kind === 'farm') targetH = bh * 1.0;
  if (b.kind === 'stockpile' || b.kind === 'quarry') targetH = Math.max(bh * 1.1, TILE * 1.0);

  if (key && useSprites && drawSprite(ctx, key, cx, cy, targetH)) {
    // progress / hp bars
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
    return;
  }

  // Procedural fallback (simple)
  const k = w.kingdoms.find((kk) => kk.id === b.kid);
  const roof = k?.color ?? '#c45a32';
  ctx.fillStyle = '#d4a05a';
  ctx.fillRect(px0 + 4, py0 + bh * 0.4, bw - 8, bh * 0.55);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(px0 + 2, py0 + bh * 0.42);
  ctx.lineTo(px0 + bw / 2, py0 + 2);
  ctx.lineTo(px0 + bw - 2, py0 + bh * 0.42);
  ctx.closePath();
  ctx.fill();
}

function drawPersonFallback(ctx: CanvasRenderingContext2D, p: Person, size: number): void {
  const s = size * 0.45;
  const cx = p.x * TILE;
  const cy = p.y * TILE;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, s * 0.3, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2420';
  ctx.fillRect(cx - s * 0.13, cy - s * 0.1, Math.max(1, s * 0.09), s * 0.16);
  ctx.fillRect(cx + s * 0.04, cy - s * 0.1, Math.max(1, s * 0.09), s * 0.16);
  ctx.fillStyle = p.color;
  ctx.fillRect(cx - s * 0.15, cy - s * 0.44, s * 0.3, s * 0.32);
  ctx.fillStyle = '#f0d0b0';
  ctx.fillRect(cx - s * 0.13, cy - s * 0.7, s * 0.26, s * 0.24);
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(cx - s * 0.13, cy - s * 0.74, s * 0.26, s * 0.09);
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
