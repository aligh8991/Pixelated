/** Micro/free-pixel renderer */

import {
  MAP_W, MAP_H, TILE, CHAR_H, T, PAL,
  type World, type Kingdom, type Building, type Person,
} from './types';
import { personSprite, buildingSprite, wolfSprite, treeSprite } from './sprites';

function terrainColor(t: number, x: number, y: number): string {
  const n = ((x * 17 + y * 31) & 7);
  switch (t) {
    case T.WATER:
      return n < 2 ? PAL.waterHi : PAL.water;
    case T.SAND:
      return n < 3 ? PAL.sandHi : PAL.sand;
    case T.GRASS:
      return n < 2 ? PAL.grassHi : n > 5 ? PAL.grassDark : PAL.grass;
    case T.FOREST:
      return n < 3 ? PAL.forestHi : PAL.forest;
    case T.ROCK:
      return n < 3 ? PAL.rockHi : PAL.rock;
    case T.FARM:
      return n < 3 ? PAL.farmHi : PAL.farm;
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
  ctx.fillStyle = PAL.deepWater;
  ctx.fillRect(0, 0, cssW, cssH);

  // Visible cell range
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(MAP_W, Math.ceil((cam.x + cssW / zoom) / TILE) + 1);
  const y1 = Math.min(MAP_H, Math.ceil((cam.y + cssH / zoom) / TILE) + 1);

  const ox = -cam.x * zoom;
  const oy = -cam.y * zoom;

  // Terrain
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = w.terrain[y * MAP_W + x];
      ctx.fillStyle = terrainColor(t, x, y);
      ctx.fillRect(ox + x * tile, oy + y * tile, tile + 0.5, tile + 0.5);
    }
  }

  // Soft coast / edge blend (free-pixel feel)
  if (zoom > 0.6) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const t = w.terrain[y * MAP_W + x];
        if (t !== T.GRASS && t !== T.SAND) continue;
        const i = y * MAP_W + x;
        const left = x > 0 ? w.terrain[i - 1] : t;
        if (left === T.WATER) {
          ctx.fillStyle = 'rgba(42,106,154,0.25)';
          ctx.fillRect(ox + x * tile, oy + y * tile, tile * 0.3, tile);
        }
      }
    }
  }

  // Trees on forest (LOD: fewer when zoomed out)
  const treeStep = zoom < 0.5 ? 3 : zoom < 0.8 ? 2 : 1;
  const tree = treeSprite();
  if (zoom > 0.35) {
    for (let y = y0; y < y1; y += treeStep) {
      for (let x = x0; x < x1; x += treeStep) {
        if (w.terrain[y * MAP_W + x] !== T.FOREST) continue;
        if (w.woodLeft[y * MAP_W + x] <= 0) continue;
        const jitter = ((x * 13 + y * 7) & 3);
        const sx = ox + x * tile + jitter;
        const sy = oy + y * tile - tile * 0.3;
        ctx.drawImage(tree, sx, sy, tile * 0.95, tile * 1.15);
      }
    }
  }

  // Buildings (sorted by y for simple depth)
  const builds = w.buildings
    .filter((b) => b.x + b.w >= x0 && b.x <= x1 && b.y + b.h >= y0 && b.y <= y1)
    .slice()
    .sort((a, b) => a.y + a.h - (b.y + b.h));

  for (const b of builds) {
    drawBuilding(ctx, w, b, ox, oy, tile, zoom);
  }

  // Units — hide if inside a done building footprint
  const people = w.people.filter((p) => p.hp > 0);
  for (const p of people) {
    if (p.x < x0 - 1 || p.x > x1 + 1 || p.y < y0 - 1 || p.y > y1 + 1) continue;
    if (isInsideBuilding(w, p.x, p.y)) continue;
    drawPerson(ctx, w, p, ox, oy, tile, zoom);
  }

  // Wolves
  for (const wolf of w.wolves) {
    if (wolf.hp <= 0) continue;
    if (wolf.x < x0 || wolf.x > x1 || wolf.y < y0 || wolf.y > y1) continue;
    const strip = wolfSprite();
    const fw = strip.width / 4;
    const frame = (wolf.frame | 0) % 4;
    const sx = ox + wolf.x * tile;
    const sy = oy + wolf.y * tile - 2 * zoom;
    ctx.drawImage(strip, frame * fw, 0, fw, strip.height, sx, sy, 12 * zoom, 8 * zoom);
  }

  // Projectiles
  for (const pr of w.projectiles) {
    ctx.fillStyle = pr.kind === 'arrow' ? '#c0c0a0' : '#6a6a6a';
    ctx.beginPath();
    ctx.arc(ox + pr.x * tile, oy + pr.y * tile, (pr.kind === 'arrow' ? 1.5 : 3) * zoom, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flash / shake overlay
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
    // construction scaffold
    ctx.globalAlpha = 0.35 + b.progress * 0.65;
    ctx.drawImage(img, sx, sy, bw, bh);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(sx, sy, bw * b.progress, bh);
  } else {
    ctx.drawImage(img, sx, sy, bw, bh);
  }

  // HP bar if damaged
  if (b.done && b.hp < b.maxHp * 0.95 && zoom > 0.5) {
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
  if (zoom < 0.3) {
    // LOD: dot
    const k = kingdomOf(w, p.kid);
    ctx.fillStyle = k?.color ?? '#ccc';
    ctx.fillRect(ox + p.x * tile, oy + p.y * tile, 2 * zoom, 2 * zoom);
    return;
  }

  const k = kingdomOf(w, p.kid);
  const race = k?.race ?? 'human';
  const strip = personSprite(p.role, race, p.color || k?.color || '#888');
  const fw = strip.width / 4;
  const frame = (p.frame | 0) % 4;
  const pw = 10 * zoom;
  const ph = CHAR_H * zoom;
  const sx = ox + p.x * tile - pw * 0.3;
  const sy = oy + p.y * tile - ph * 0.75;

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


/** Small overview map */
export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  w: World,
  mx: number,
  my: number,
  size: number
) {
  const cell = size / Math.max(MAP_W, MAP_H);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(mx - 2, my - 2, size + 4, size + 4);
  // sample terrain
  const step = Math.max(1, (MAP_W / size) | 0);
  for (let y = 0; y < MAP_H; y += step) {
    for (let x = 0; x < MAP_W; x += step) {
      const t = w.terrain[y * MAP_W + x];
      ctx.fillStyle =
        t === T.WATER ? '#1a3a5c' :
        t === T.SAND ? '#c2b280' :
        t === T.FOREST ? '#2d5a2d' :
        t === T.ROCK ? '#6a6a6a' :
        t === T.FARM ? '#8a9a3a' : '#4a8a4a';
      ctx.fillRect(mx + x * cell, my + y * cell, cell * step + 0.5, cell * step + 0.5);
    }
  }
  for (const k of w.kingdoms) {
    ctx.fillStyle = k.color;
    ctx.fillRect(mx + k.keepX * cell - 1, my + k.keepY * cell - 1, 3, 3);
  }
  // camera rect
  const cam = w.camera;
  const vw = (ctx.canvas.clientWidth / (TILE * cam.zoom)) * cell;
  const vh = (ctx.canvas.clientHeight / (TILE * cam.zoom)) * cell;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.strokeRect(mx + cam.x * cell, my + cam.y * cell, vw, vh);
}
