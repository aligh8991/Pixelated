/** BFS pathfinding with wall awareness */

import { MAP_W, MAP_H, inMap, idx, type World, type Building } from './types';

const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];

let stamp = 1;
const visited = new Int32Array(MAP_W * MAP_H);
const prev = new Int32Array(MAP_W * MAP_H);
const queue = new Int32Array(MAP_W * MAP_H);

function isWallLike(b: Building): boolean {
  return (
    (b.kind === 'palisade' || b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower') &&
    b.done &&
    !b.upgrading
  );
}

/** Tile blocked for movement. allowId = person/building that may stand on its own tower/gate */
export function tileBlocked(
  w: World,
  x: number,
  y: number,
  forWolf = false,
  allowId = -1
): boolean {
  if (!inMap(x, y)) return true;
  const t = w.terrain[idx(x, y)];
  if (t === 0) return true; // water

  for (const b of w.buildings) {
    if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h) continue;
    if (!b.done && b.kind !== 'gate') continue;

    if (b.kind === 'gate' && b.done) {
      // Gates open for same kingdom people, closed for wolves / enemies
      if (forWolf) return true;
      if (allowId >= 0) {
        const p = w.people.find((pp) => pp.id === allowId);
        if (p && p.kid === b.kid) return false;
      }
      // Default: passable for humans (simplified open gates)
      return false;
    }

    if (b.kind === 'tower' && b.done) {
      if (allowId >= 0 && b.id === allowId) return false;
      const p = w.people.find((pp) => pp.id === allowId);
      if (p && p.towerId === b.id) return false;
      return true;
    }

    if (isWallLike(b) || (b.upgrading && (b.kind === 'palisade' || b.kind === 'wall'))) {
      return true;
    }
  }
  return false;
}

export function findPath(
  w: World,
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  forWolf = false,
  allowId = -1,
  budget = 2500
): { x: number; y: number }[] {
  sx = sx | 0;
  sy = sy | 0;
  gx = gx | 0;
  gy = gy | 0;
  if (!inMap(sx, sy) || !inMap(gx, gy)) return [];
  if (sx === gx && sy === gy) return [];

  stamp++;
  if (stamp > 2_000_000_000) {
    visited.fill(0);
    stamp = 1;
  }

  const start = idx(sx, sy);
  const goal = idx(gx, gy);
  visited[start] = stamp;
  prev[start] = -1;
  queue[0] = start;
  let head = 0;
  let tail = 1;
  let found = false;
  let steps = 0;

  while (head < tail && steps < budget) {
    steps++;
    const cur = queue[head++];
    if (cur === goal) {
      found = true;
      break;
    }
    const cx = cur % MAP_W;
    const cy = (cur / MAP_W) | 0;

    for (let d = 0; d < 8; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (!inMap(nx, ny)) continue;
      // prevent corner cutting
      if (d >= 4) {
        if (tileBlocked(w, cx + DIRS[d][0], cy, forWolf, allowId)) continue;
        if (tileBlocked(w, cx, cy + DIRS[d][1], forWolf, allowId)) continue;
      }
      if (tileBlocked(w, nx, ny, forWolf, allowId) && !(nx === gx && ny === gy)) continue;
      const ni = idx(nx, ny);
      if (visited[ni] === stamp) continue;
      visited[ni] = stamp;
      prev[ni] = cur;
      queue[tail++] = ni;
    }
  }

  if (!found) return [];

  const path: { x: number; y: number }[] = [];
  let c = goal;
  while (c !== start && c !== -1) {
    path.push({ x: c % MAP_W, y: (c / MAP_W) | 0 });
    c = prev[c];
  }
  path.reverse();
  return path;
}

export function moveAlong(
  ent: {
    x: number; y: number; path: { x: number; y: number }[];
    lx: number; ly: number; stuck: number;
    frame?: number; facing?: 1 | -1;
  },
  speed: number,
  dt: number
): boolean {
  if (!ent.path.length) return true;
  const next = ent.path[0];
  const dx = next.x + 0.5 - ent.x;
  const dy = next.y + 0.5 - ent.y;
  const dist = Math.hypot(dx, dy);
  if (dx !== 0 && 'facing' in ent) ent.facing = dx >= 0 ? 1 : -1;
  if ('frame' in ent && dist > 0.05) {
    ent.frame = ((ent.frame ?? 0) + dt * 8) % 4;
  }
  if (dist < 0.12) {
    ent.x = next.x + 0.5;
    ent.y = next.y + 0.5;
    ent.path.shift();
    ent.stuck = 0;
    return ent.path.length === 0;
  }
  const step = speed * dt;
  if (step >= dist) {
    ent.x = next.x + 0.5;
    ent.y = next.y + 0.5;
    ent.path.shift();
    ent.stuck = 0;
    return ent.path.length === 0;
  }
  ent.x += (dx / dist) * step;
  ent.y += (dy / dist) * step;

  // stuck detection
  if (Math.hypot(ent.x - ent.lx, ent.y - ent.ly) < 0.01) ent.stuck += dt;
  else ent.stuck = 0;
  ent.lx = ent.x;
  ent.ly = ent.y;
  if (ent.stuck > 2.5) {
    ent.path = [];
    ent.stuck = 0;
    return true;
  }
  return false;
}
