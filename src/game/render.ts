/** WorldBox-like free-pixel renderer */

import {
  MAP_W, MAP_H, TILE, CHAR_H, T, PAL,
  type World, type Kingdom, type Building, type Person,
} from './types';
import { personSprite, buildingSprite, wolfSprite, treeSprite } from './sprites';

function terrainColor(t: number, x: number, y: number): string {
  const n = ((x * 17 + y * 31) & 15);
  switch (t) {
    case T.WATER:
      return n < 4 ? PAL.waterHi : n > 12 ? PAL.deepWater : PAL.water;
    case T.SAND:
      return n < 5 ? PAL.sandHi : PAL.sand;
    case T.GRASS:
      return n < 3 ? PAL.grassHi : n > 12 ? PAL.grassDark : PAL.grass;
    case T.FOREST:
      return n < 5 ? '#356a35' : '#2a5a2a';
    case T.ROCK:
      return n < 4 ? PAL.rockHi : PAL.rock;
    case T.FARM:
      return n < 4 ? PAL.farmHi : PAL.farm;
    default:
      return PAL.grass;
  }
}

function kingdomOf(w: World, kid: number): Kingdom | undefined {
  return w.kingdoms.find((k) => k.id === kid);
}

export function drawWorld(ctx: CanvasRenderingContext2D, w: World, cssW: number, cssH: number) {
  const cam = w.camera;
  const zoom = cam.zoom;
  const tile = TILE * zoom;

  ctx.imageSmoothingEnabled = false;

  // Ocean backdrop
  ctx.fillStyle = PAL.deepWater;
  ctx.fillRect(0, 0, cssW, cssH);

  const x0 = Math.max(0, Math.floor(cam.x) - 1);
  const y0 = Math.max(0, Math.floor(cam.y) - 1);
  const x1 = Math.min(MAP_W, Math.ceil(cam.x + cssW / tile) + 1);
  const y1 = Math.min(MAP_H, Math.ceil(cam.y + cssH / tile) + 1);

  const ox = -cam.x * tile;
  const oy = -cam.y * tile;

  // Terrain fill
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      ctx.fillStyle = terrainColor(t, x, y);
      ctx.fillRect(ox + x * tile, oy + y * tile, tile + 0.6, tile + 0.6);
    }
  }

  // Soft coast blend
  if (zoom > 0.4) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const t = w.terrain[y * MAP_W + x];
        if (t !== T.SAND && t !== T.GRASS) continue;
        const i = y * MAP_W + x;
        if (x > 0 && w.terrain[i - 1] === T.WATER) {
          ctx.fillStyle = 'rgba(42,106,154,0.28)';
          ctx.fillRect(ox + x * tile, oy + y * tile, tile * 0.35, tile);
        }
        if (y > 0 && w.terrain[i - MAP_W] === T.WATER) {
          ctx.fillStyle = 'rgba(42,106,154,0.2)';
          ctx.fillRect(ox + x * tile, oy + y * tile, tile, tile * 0.3);
        }
      }
    }
  }

  // Forest trees — free-pixel clumps
  const treeStep = zoom < 0.4 ? 4 : zoom < 0.7 ? 2 : 1;
  if (zoom > 0.28) {
    for (let y = y0; y < y1; y += treeStep) {
      for (let x = x0; x < x1; x += treeStep) {
        if (w.terrain[y * MAP_W + x] !== T.FOREST) continue;
        if (w.woodLeft[y * MAP_W + x] <= 0) continue;
        const v = (x * 3 + y * 7) & 3;
        const tree = treeSprite(v);
        const jx = ((x * 13) & 5) - 2;
        const jy = ((y * 11) & 5) - 2;
        const sx = ox + x * tile + jx * zoom;
        const sy = oy + y * tile - tile * 0.35 + jy * zoom;
        const s = tile * (1.1 + (v % 3) * 0.1);
        ctx.drawImage(tree, sx, sy, s, s * 1.15);
      }
    }
  }

  // Buildings sorted by bottom for depth
  const builds = w.buildings
    .filter((b) => b.x + b.w >= x0 && b.x <= x1 && b.y + b.h >= y0 && b.y <= y1)
    .slice()
    .sort((a, b) => a.y + a.h - (b.y + b.h));

  for (const b of builds) drawBuilding(ctx, w, b, ox, oy, tile, zoom);

  // Units
  for (const p of w.people) {
    if (p.hp <= 0) continue;
    if (p.x < x0 - 1 || p.x > x1 + 1 || p.y < y0 - 1 || p.y > y1 + 1) continue;
    if (isInsideBuilding(w, p.x, p.y)) continue;
    drawPerson(ctx, w, p, ox, oy, tile, zoom);
  }

  for (const wolf of w.wolves) {
    if (wolf.hp <= 0) continue;
    if (wolf.x < x0 || wolf.x > x1 || wolf.y < y0 || wolf.y > y1) continue;
    const strip = wolfSprite();
    const fw = strip.width / 4;
    const frame = (wolf.frame | 0) % 4;
    ctx.drawImage(
      strip,
      frame * fw, 0, fw, strip.height,
      ox + wolf.x * tile,
      oy + wolf.y * tile - 3 * zoom,
      14 * zoom,
      10 * zoom
    );
  }

  for (const pr of w.projectiles) {
    ctx.fillStyle = pr.kind === 'arrow' ? '#d0d0b0' : '#6a6a6a';
    ctx.beginPath();
    ctx.arc(ox + pr.x * tile, oy + pr.y * tile, (pr.kind === 'arrow' ? 1.5 : 3) * zoom, 0, Math.PI * 2);
    ctx.fill();
  }

  if (w.flash > 0) {
    ctx.fillStyle = `rgba(255,255,220,${Math.min(0.35, w.flash)})`;
    ctx.fillRect(0, 0, cssW, cssH);
  }
}

function isInsideBuilding(w: World, x: number, y: number): boolean {
  const ix = x | 0;
  const iy = y | 0;
  for (const b of w.buildings) {
    if (!b.done) continue;
    if (b.kind === 'farm' || b.kind === 'banner' || b.kind === 'grave') continue;
    if (ix >= b.x && ix < b.x + b.w && iy >= b.y && iy < b.y + b.h) return true;
  }
  return false;
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  w: World,
  b: Building,
  ox: number,
  oy: number,
  tile: number,
  zoom: number
) {
  const k = kingdomOf(w, b.kid);
  const color = k?.color ?? '#888';
  const img = buildingSprite(b.kind, color);
  const sx = ox + b.x * tile;
  const sy = oy + b.y * tile;
  const bw = b.w * tile;
  const bh = b.h * tile;

  if (!b.done) {
    ctx.globalAlpha = 0.3 + b.progress * 0.7;
    ctx.drawImage(img, sx, sy, bw, bh);
    ctx.globalAlpha = 1;
  } else {
    ctx.drawImage(img, sx, sy, bw, bh);
  }

  if (b.done && b.hp < b.maxHp * 0.95 && zoom > 0.45) {
    const pct = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(sx + 2, sy - 4 * zoom, bw - 4, 2 * zoom);
    ctx.fillStyle = pct > 0.5 ? '#4a8a4a' : pct > 0.25 ? '#c0a040' : '#a03a3a';
    ctx.fillRect(sx + 2, sy - 4 * zoom, (bw - 4) * pct, 2 * zoom);
  }
}

function drawPerson(
  ctx: CanvasRenderingContext2D,
  w: World,
  p: Person,
  ox: number,
  oy: number,
  tile: number,
  zoom: number
) {
  if (zoom < 0.28) {
    const k = kingdomOf(w, p.kid);
    ctx.fillStyle = k?.color ?? '#ccc';
    ctx.fillRect(ox + p.x * tile, oy + p.y * tile, Math.max(2, 2.5 * zoom), Math.max(2, 2.5 * zoom));
    return;
  }

  const k = kingdomOf(w, p.kid);
  const race = k?.race ?? 'human';
  const strip = personSprite(p.role, race, p.color || k?.color || '#888');
  const fw = strip.width / 4;
  const frame = (p.frame | 0) % 4;
  const pw = 12 * zoom;
  const ph = 16 * zoom;
  const sx = ox + p.x * tile - pw * 0.35;
  const sy = oy + p.y * tile - ph * 0.8;

  ctx.save();
  if (p.facing < 0) {
    ctx.translate(sx + pw, sy);
    ctx.scale(-1, 1);
    ctx.drawImage(strip, frame * fw, 0, fw, strip.height, 0, 0, pw, ph);
  } else {
    ctx.drawImage(strip, frame * fw, 0, fw, strip.height, sx, sy, pw, ph);
  }
  ctx.restore();
}
