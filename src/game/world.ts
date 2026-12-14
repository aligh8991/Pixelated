/** World generation and helpers */

import {
  MAP_W, MAP_H, T, BSIZE, inMap, idx,
  type World, type Terrain, type Kingdom, type Building, type Person,
  type Personality, type Race, type BKind, RACE_INFO,
} from './types';

const FOLK: { name: string; color: string; banner: string; race: Race }[] = [
  { name: 'Amber', color: '#c47a3a', banner: '#e8a04a', race: 'human' },
  { name: 'Holt', color: '#3a6b4a', banner: '#5a9b6a', race: 'elf' },
  { name: 'Riven', color: '#4a5a8a', banner: '#6a7aba', race: 'human' },
  { name: 'Cinder', color: '#8a3a3a', banner: '#ba5a5a', race: 'orc' },
  { name: 'Moss', color: '#2a6a5a', banner: '#4a9a7a', race: 'elf' },
  { name: 'Thorn', color: '#6a4a2a', banner: '#9a7a4a', race: 'dwarf' },
];

const RACES: Race[] = ['human', 'elf', 'orc', 'dwarf'];
const NAMES = [
  'Ash', 'Bram', 'Cora', 'Dunn', 'Eira', 'Finn', 'Gwen', 'Hale',
  'Ivy', 'Joss', 'Kell', 'Lark', 'Mira', 'Noll', 'Opal', 'Pax',
  'Quinn', 'Reed', 'Sable', 'Tess', 'Ulric', 'Vesper', 'Wren', 'Yara',
];
const PERSONALITIES: Personality[] = ['turtle', 'raider', 'farmer', 'proud'];

export function rng(w: World): number {
  let s = w.rngState | 0;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  w.rngState = s;
  return (s >>> 0) / 4294967296;
}

export function roll(w: World, n: number): number {
  return (rng(w) * n) | 0;
}

function noise2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export function createWorld(seed = Date.now() & 0xffff): World {
  const w: World = {
    seed,
    rngState: seed ^ 0x9e3779b9,
    terrain: new Uint8Array(MAP_W * MAP_H),
    woodLeft: new Uint8Array(MAP_W * MAP_H),
    occ: new Int32Array(MAP_W * MAP_H),
    buildings: [],
    people: [],
    wolves: [],
    projectiles: [],
    kingdoms: [],
    nextId: 1,
    tick: 0,
    year: 1,
    season: 'spring',
    speed: 1,
    selected: { type: null, id: 0 },
    tool: 'pan',
    paintTerrain: T.GRASS,
    chronicle: [],
    camera: { x: MAP_W / 2 - 12, y: MAP_H / 2 - 10, zoom: 0.55 },
    shake: 0,
    flash: 0,
    paused: false,
    laws: { hunger: true, aging: true, beasts: true, sieges: true, seasons: true },
    favorites: [],
  };

  const cx = MAP_W / 2;
  const cy = MAP_H / 2;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const dx = (x - cx) / (MAP_W * 0.42);
      const dy = (y - cy) / (MAP_H * 0.42);
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n =
        noise2(x * 0.07, y * 0.07, seed) * 0.45 +
        noise2(x * 0.18, y * 0.18, seed + 1) * 0.3 +
        noise2(x * 0.04, y * 0.04, seed + 2) * 0.25;
      const h = 0.6 - dist + n * 0.38;
      const i = idx(x, y);
      if (h < 0.12) {
        w.terrain[i] = T.WATER;
      } else if (h < 0.2) {
        w.terrain[i] = T.SAND;
      } else if (h > 0.72 && n > 0.55) {
        w.terrain[i] = T.ROCK;
      } else if (n > 0.62) {
        w.terrain[i] = T.FOREST;
        w.woodLeft[i] = 3 + roll(w, 3);
      } else {
        w.terrain[i] = T.GRASS;
      }
    }
  }

  // Plant several kingdoms
  for (let i = 0; i < 5; i++) plantKingdom(w, i);
  log(w, 'The island awakens.');
  return w;
}

export function plantKingdom(w: World, folkIndex?: number): Kingdom | null {
  const folk = FOLK[(folkIndex ?? w.kingdoms.length) % FOLK.length];
  // Find grass patch away from others
  for (let attempt = 0; attempt < 80; attempt++) {
    const x = 12 + roll(w, MAP_W - 24);
    const y = 12 + roll(w, MAP_H - 24);
    if (w.terrain[idx(x, y)] !== T.GRASS && w.terrain[idx(x, y)] !== T.SAND) continue;
    let far = true;
    for (const k of w.kingdoms) {
      if (Math.hypot(k.keepX - x, k.keepY - y) < 28) {
        far = false;
        break;
      }
    }
    if (!far) continue;

    const race: Race = folk.race ?? RACES[w.kingdoms.length % RACES.length];
    const k: Kingdom = {
      id: w.nextId++,
      name: folk.name,
      color: folk.color,
      banner: folk.banner,
      race,
      keepX: x,
      keepY: y,
      wood: race === 'elf' ? 30 : 24,
      stone: race === 'dwarf' ? 16 : 8,
      food: 28,
      gold: 12,
      popularity: 65,
      tax: 1,
      rations: 1,
      morale: 70,
      castleStage: 1,
      personality: PERSONALITIES[roll(w, PERSONALITIES.length)],
      hostility: {},
      intent: 'settling',
      pop: 0,
      deaths: 0,
      births: 0,
      secure: false,
      wallPlan: [],
      lord: NAMES[roll(w, NAMES.length)],
    };
    w.kingdoms.push(k);

    const [kw, kh] = BSIZE.keep;
    addBuilding(w, k.id, 'keep', x, y, kw, kh, true);
    // clear forest around keep
    for (let dy = -2; dy < kh + 2; dy++) {
      for (let dx = -2; dx < kw + 2; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (!inMap(tx, ty)) continue;
        const t = w.terrain[idx(tx, ty)];
        if (t === T.FOREST || t === T.WATER) w.terrain[idx(tx, ty)] = T.GRASS;
        w.woodLeft[idx(tx, ty)] = 0;
      }
    }
    // starter people
    for (let i = 0; i < 6; i++) {
      spawnPerson(w, k.id, x + roll(w, 4), y + kh + roll(w, 3));
    }
    // wall plan (rectangle)
    const margin = 5;
    const x0 = x - margin;
    const y0 = y - margin;
    const x1 = x + kw + margin;
    const y1 = y + kh + margin;
    for (let wx = x0; wx <= x1; wx++) {
      k.wallPlan.push({ x: wx, y: y0, kind: 'palisade' });
      k.wallPlan.push({ x: wx, y: y1, kind: 'palisade' });
    }
    for (let wy = y0 + 1; wy < y1; wy++) {
      k.wallPlan.push({ x: x0, y: wy, kind: 'palisade' });
      k.wallPlan.push({ x: x1, y: wy, kind: 'palisade' });
    }
    // gate
    k.wallPlan.push({ x: x + 1, y: y1, kind: 'gate' });

    log(w, `${k.name} founds a ${RACE_INFO[race].label} settlement.`, k.id);
    return k;
  }
  return null;
}

export function addBuilding(
  w: World,
  kid: number,
  kind: BKind,
  x: number,
  y: number,
  bw?: number,
  bh?: number,
  done = false
): Building {
  const [dw, dh] = BSIZE[kind] || [1, 1];
  const width = bw ?? dw;
  const height = bh ?? dh;
  const maxHp =
    kind === 'keep' ? 200 :
    kind === 'wall' || kind === 'tower' ? 80 :
    kind === 'gate' ? 100 :
    kind === 'palisade' ? 40 : 50;
  const b: Building = {
    id: w.nextId++,
    kid,
    kind,
    x: x | 0,
    y: y | 0,
    w: width,
    h: height,
    hp: done ? maxHp : 1,
    maxHp,
    progress: done ? 1 : 0,
    done,
  };
  w.buildings.push(b);
  return b;
}

export function spawnPerson(w: World, kid: number, x: number, y: number): Person {
  const k = w.kingdoms.find((kk) => kk.id === kid);
  const roles = ['villager', 'farmer', 'woodcutter', 'mason', 'spear', 'archer'] as const;
  const role = roles[roll(w, roles.length)];
  const p: Person = {
    id: w.nextId++,
    kid,
    x,
    y,
    role,
    hp: 10,
    maxHp: 10,
    hunger: 0,
    age: 16 + roll(w, 20),
    name: NAMES[roll(w, NAMES.length)],
    task: null,
    path: [],
    carrying: null,
    work: 0,
    color: k?.color ?? '#888',
    lx: x,
    ly: y,
    stuck: 0,
    frame: roll(w, 4),
    facing: 1,
  };
  w.people.push(p);
  if (k) k.pop = w.people.filter((pp) => pp.kid === kid && pp.hp > 0).length;
  return p;
}

export function spawnWolf(w: World): void {
  for (let i = 0; i < 30; i++) {
    const x = roll(w, MAP_W);
    const y = roll(w, MAP_H);
    if (w.terrain[idx(x, y)] !== T.FOREST) continue;
    w.wolves.push({
      id: w.nextId++,
      x, y,
      hp: 8,
      path: [],
      lx: x, ly: y,
      stuck: 0,
      frame: 0,
    });
    return;
  }
}

export function paint(w: World, x: number, y: number, t: Terrain): void {
  if (!inMap(x, y)) return;
  w.terrain[idx(x, y)] = t;
  w.woodLeft[idx(x, y)] = t === T.FOREST ? 4 : 0;
}

export function lightning(w: World, x: number, y: number): void {
  w.flash = 0.4;
  w.shake = 0.3;
  for (const p of w.people) {
    if (Math.hypot(p.x - x, p.y - y) < 3) p.hp -= 8;
  }
  for (const b of w.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < 3) b.hp -= 25;
  }
  log(w, 'Lightning strikes!');
}

export function fertility(w: World, x: number, y: number): void {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const tx = (x | 0) + dx;
      const ty = (y | 0) + dy;
      if (!inMap(tx, ty)) continue;
      const t = w.terrain[idx(tx, ty)];
      if (t === T.GRASS || t === T.SAND) w.terrain[idx(tx, ty)] = T.FARM;
    }
  }
  log(w, 'The land grows fertile.');
}

export function blight(w: World, x: number, y: number): void {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const tx = (x | 0) + dx;
      const ty = (y | 0) + dy;
      if (!inMap(tx, ty)) continue;
      if (w.terrain[idx(tx, ty)] === T.FARM) w.terrain[idx(tx, ty)] = T.GRASS;
      w.woodLeft[idx(tx, ty)] = 0;
    }
  }
  log(w, 'Blight withers the crops.');
}

export function quake(w: World, x: number, y: number): void {
  w.shake = 0.5;
  for (const b of w.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < 8) b.hp -= 15;
  }
  log(w, 'The earth trembles.');
}

export function log(w: World, text: string, kid?: number): void {
  w.chronicle.unshift({ year: w.year, text, kid });
  if (w.chronicle.length > 60) w.chronicle.length = 60;
}

export function nearestTerrain(
  w: World,
  x: number,
  y: number,
  t: Terrain,
  radius: number
): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = radius + 1;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const tx = (x | 0) + dx;
      const ty = (y | 0) + dy;
      if (!inMap(tx, ty)) continue;
      if (w.terrain[idx(tx, ty)] !== t) continue;
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        best = { x: tx, y: ty };
      }
    }
  }
  return best;
}

export function pickAt(w: World, wx: number, wy: number): World['selected'] {
  const tx = wx | 0;
  const ty = wy | 0;
  for (const p of w.people) {
    if (p.hp > 0 && Math.hypot(p.x - wx, p.y - wy) < 0.7) {
      return { type: 'person', id: p.id };
    }
  }
  for (const b of w.buildings) {
    if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) {
      return { type: 'building', id: b.id };
    }
  }
  for (const k of w.kingdoms) {
    if (Math.hypot(k.keepX + 1.5 - wx, k.keepY + 1.5 - wy) < 3) {
      return { type: 'kingdom', id: k.id };
    }
  }
  return { type: null, id: 0 };
}

export function inspect(w: World): string {
  const s = w.selected;
  if (s.type === 'person') {
    const p = w.people.find((pp) => pp.id === s.id);
    if (!p) return '';
    const k = w.kingdoms.find((kk) => kk.id === p.kid);
    return `${p.name} · ${p.role} · ${k?.race ?? ''} · hp ${p.hp | 0} · ${p.task?.kind ?? 'idle'}`;
  }
  if (s.type === 'building') {
    const b = w.buildings.find((bb) => bb.id === s.id);
    if (!b) return '';
    return `${b.kind} · ${b.w}x${b.h} · hp ${b.hp | 0}/${b.maxHp} · ${b.done ? 'done' : `build ${(b.progress * 100) | 0}%`}`;
  }
  if (s.type === 'kingdom') {
    const k = w.kingdoms.find((kk) => kk.id === s.id);
    if (!k) return '';
    const race = RACE_INFO[k.race ?? 'human']?.label ?? 'Human';
    let war = '';
    if (k.warTarget) {
      const foe = w.kingdoms.find((kk) => kk.id === k.warTarget);
      war = foe ? ` · WAR(${k.warGoal ?? 'raid'}) vs ${foe.name}` : '';
    }
    return `${k.name} (${race}) · stage ${k.castleStage ?? 1} · pop ${k.pop} · P${(k.popularity | 0)} · food ${k.food | 0} · ${k.intent}${war}`;
  }
  return '';
}

export function saveWorld(w: World): string {
  return JSON.stringify({
    seed: w.seed,
    rngState: w.rngState,
    terrain: Array.from(w.terrain),
    woodLeft: Array.from(w.woodLeft),
    buildings: w.buildings,
    people: w.people.map((p) => ({ ...p, path: [] })),
    wolves: w.wolves.map((ww) => ({ ...ww, path: [] })),
    kingdoms: w.kingdoms,
    nextId: w.nextId,
    tick: w.tick,
    year: w.year,
    season: w.season,
    chronicle: w.chronicle.slice(0, 40),
    laws: w.laws,
    favorites: w.favorites,
  });
}

export function loadWorld(data: string): World | null {
  try {
    const d = JSON.parse(data);
    const w = createWorld(d.seed);
    w.rngState = d.rngState;
    if (d.terrain?.length === MAP_W * MAP_H) {
      w.terrain = new Uint8Array(d.terrain);
      w.woodLeft = new Uint8Array(d.woodLeft);
    }
    w.buildings = d.buildings || [];
    w.people = (d.people || []).map((p: Person) => ({
      ...p,
      frame: p.frame ?? 0,
      facing: p.facing ?? 1,
      path: [],
    }));
    w.wolves = (d.wolves || []).map((ww: { frame?: number }) => ({ ...ww, frame: ww.frame ?? 0, path: [] }));
    w.kingdoms = d.kingdoms || [];
    for (const k of w.kingdoms) {
      if (!k.race) k.race = RACES[k.id % RACES.length];
      if (k.popularity == null) k.popularity = 60;
      if (k.tax == null) k.tax = 1;
      if (k.rations == null) k.rations = 1;
      if (k.gold == null) k.gold = 10;
      if (k.castleStage == null) k.castleStage = 1;
    }
    w.nextId = d.nextId || 1;
    w.tick = d.tick || 0;
    w.year = d.year || 1;
    w.season = d.season || 'spring';
    w.chronicle = d.chronicle || [];
    w.laws = d.laws || w.laws;
    w.favorites = d.favorites || [];
    return w;
  } catch {
    return null;
  }
}
