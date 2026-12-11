/** World generation, mutation helpers, planting kingdoms */

import {
  MAP_W,
  MAP_H,
  T,
  inMap,
  idx,
  type World,
  type Terrain,
  type Kingdom,
  type Building,
  type Person,
  type Personality,
  type ChronicleEntry,
  type Race,
  RACE_INFO,
} from './types';

const FOLK = [
  { name: 'Amber', color: '#c47a3a', banner: '#e8a04a', race: 'human' as Race },
  { name: 'Holt', color: '#3a6b4a', banner: '#5a9b6a', race: 'elf' as Race },
  { name: 'Riven', color: '#4a5a8a', banner: '#6a7aba', race: 'human' as Race },
  { name: 'Cinder', color: '#8a3a3a', banner: '#ba5a5a', race: 'orc' as Race },
  { name: 'Moss', color: '#2a6a5a', banner: '#4a9a7a', race: 'elf' as Race },
  { name: 'Thorn', color: '#6a4a2a', banner: '#9a7a4a', race: 'dwarf' as Race },
];

const RACES: Race[] = ['human', 'elf', 'orc', 'dwarf'];

const NAMES = [
  'Ash', 'Bram', 'Cora', 'Dunn', 'Eira', 'Finn', 'Gwen', 'Hale',
  'Ivy', 'Joss', 'Kell', 'Lark', 'Mira', 'Noll', 'Opal', 'Pax',
  'Quinn', 'Reed', 'Sable', 'Tess', 'Ulric', 'Vesper', 'Wren', 'Yara',
];

const PERSONALITIES: Personality[] = ['turtle', 'raider', 'farmer', 'proud'];

export function rng(w: World): number {
  // xorshift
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
    camera: { x: MAP_W / 2, y: MAP_H / 2, zoom: 0.65 },
    shake: 0,
    flash: 0,
    paused: false,
    laws: { hunger: true, aging: true, beasts: true, sieges: true, seasons: true },
    favorites: [],
  };

  // Island generation
  const cx = MAP_W / 2;
  const cy = MAP_H / 2;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const dx = (x - cx) / (MAP_W * 0.42);
      const dy = (y - cy) / (MAP_H * 0.42);
      const dist = Math.sqrt(dx * dx + dy * dy);
      const n =
        noise2(x * 0.08, y * 0.08, seed) * 0.45 +
        noise2(x * 0.2, y * 0.2, seed + 1) * 0.3 +
        noise2(x * 0.05, y * 0.05, seed + 2) * 0.25;
      const h = 0.62 - dist + n * 0.35;
      const i = idx(x, y);
      if (h < 0.12) {
        w.terrain[i] = T.WATER;
      } else if (h < 0.2) {
        w.terrain[i] = T.SAND;
      } else if (h > 0.72 && noise2(x * 0.15, y * 0.15, seed + 3) > 0.55) {
        w.terrain[i] = T.ROCK;
      } else if (noise2(x * 0.12, y * 0.12, seed + 4) > 0.62 && h > 0.28) {
        w.terrain[i] = T.FOREST;
        w.woodLeft[i] = 3 + roll(w, 3);
      } else {
        w.terrain[i] = T.GRASS;
      }
    }
  }

  // Plant two starter kingdoms on opposite shores
  plantKingdom(w, 0);
  plantKingdom(w, 1);

  log(w, 'The island wakes. Two folk raise banners.');
  return w;
}

function findKeepSite(w: World): { x: number; y: number } | null {
  for (let attempt = 0; attempt < 80; attempt++) {
    const x = 8 + roll(w, MAP_W - 16);
    const y = 8 + roll(w, MAP_H - 16);
    if (!isGoodKeep(w, x, y)) continue;
    // away from other keeps
    let ok = true;
    for (const k of w.kingdoms) {
      if (Math.hypot(k.keepX - x, k.keepY - y) < 22) ok = false;
    }
    if (ok) return { x, y };
  }
  return null;
}

function isGoodKeep(w: World, x: number, y: number): boolean {
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const t = w.terrain[idx(x + dx, y + dy)];
      if (t === T.WATER || t === T.ROCK || t === T.FOREST) return false;
    }
  }
  return true;
}

export function plantKingdom(w: World, folkIndex?: number): Kingdom | null {
  const site = findKeepSite(w);
  if (!site) return null;
  const fi = folkIndex ?? w.kingdoms.length % FOLK.length;
  const folk = FOLK[fi % FOLK.length];
  const kid = w.nextId++;
  const personality = PERSONALITIES[roll(w, PERSONALITIES.length)];
  // Cycle races; folk table suggests defaults but every kingdom gets a race
  const race: Race = folk.race ?? RACES[w.kingdoms.length % RACES.length];

  const k: Kingdom = {
    id: kid,
    name: folk.name,
    color: folk.color,
    banner: folk.banner,
    race,
    keepX: site.x,
    keepY: site.y,
    wood: race === 'elf' ? 28 : 24,
    stone: race === 'dwarf' ? 14 : 8,
    food: 40,
    gold: 10,
    popularity: 65,
    tax: 1,
    rations: 1,
    morale: 70,
    castleStage: 1,
    personality,
    hostility: {},
    intent: 'settling',
    pop: 0,
    deaths: 0,
    births: 0,
    secure: false,
    wallPlan: [],
    lord: NAMES[roll(w, NAMES.length)],
  };

  // Register kingdom BEFORE spawning people (spawnPerson looks it up)
  w.kingdoms.push(k);

  // Keep 2x2
  addBuilding(w, kid, 'keep', site.x, site.y, 2, 2, true);
  // Stockpile + granary
  addBuilding(w, kid, 'stockpile', site.x + 3, site.y, 1, 1, true);
  addBuilding(w, kid, 'granary', site.x + 3, site.y + 1, 1, 1, true);
  // Initial farms
  for (let i = 0; i < 2; i++) {
    const fx = site.x - 2 + roll(w, 6);
    const fy = site.y + 3 + roll(w, 3);
    if (inMap(fx, fy) && w.terrain[idx(fx, fy)] === T.GRASS) {
      addBuilding(w, kid, 'farm', fx, fy, 1, 1, false);
      w.terrain[idx(fx, fy)] = T.FARM;
    }
  }

  // Starter people
  for (let i = 0; i < 6; i++) {
    spawnPerson(w, kid, site.x + 0.5 + roll(w, 3), site.y + 2.5 + roll(w, 2));
  }

  // Wall plan ring
  planWallRing(w, k);

  log(w, `${k.name} raises a keep under ${k.lord}.`, kid);
  return k;
}

function planWallRing(w: World, k: Kingdom): void {
  const cx = k.keepX + 1;
  const cy = k.keepY + 1;
  const r = 6;
  const plan: { x: number; y: number; kind: 'palisade' | 'gate' | 'tower' }[] = [];
  const seen = new Set<string>();

  for (let a = 0; a < 64; a++) {
    const ang = (a / 64) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(ang) * r);
    const y = Math.round(cy + Math.sin(ang) * r);
    const key = `${x},${y}`;
    if (seen.has(key) || !inMap(x, y)) continue;
    if (w.terrain[idx(x, y)] === T.WATER) continue;
    seen.add(key);
    plan.push({ x, y, kind: 'palisade' });
  }

  // Gates on cardinal
  const gates = [
    { x: cx, y: cy - r },
    { x: cx, y: cy + r },
    { x: cx - r, y: cy },
    { x: cx + r, y: cy },
  ];
  for (const g of gates) {
    if (!inMap(g.x, g.y)) continue;
    const existing = plan.find((p) => p.x === g.x && p.y === g.y);
    if (existing) existing.kind = 'gate';
    else plan.push({ x: g.x, y: g.y, kind: 'gate' });
  }

  // Towers at corners
  for (let i = 0; i < plan.length; i += Math.max(4, (plan.length / 4) | 0)) {
    if (plan[i].kind === 'palisade') plan[i].kind = 'tower';
  }

  k.wallPlan = plan.slice(0, 44);
}

export function addBuilding(
  w: World,
  kid: number,
  kind: Building['kind'],
  x: number,
  y: number,
  bw = 1,
  bh = 1,
  done = false
): Building {
  const maxHp =
    kind === 'keep' ? 200 :
    kind === 'wall' ? 80 :
    kind === 'palisade' ? 40 :
    kind === 'tower' ? 60 :
    kind === 'gate' ? 70 :
    kind === 'ram' ? 50 :
    kind === 'catapult' ? 40 :
    kind === 'granary' ? 45 :
    kind === 'stockpile' ? 40 : 30;

  const b: Building = {
    id: w.nextId++,
    kid,
    kind,
    x,
    y,
    w: bw,
    h: bh,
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
  const p: Person = {
    id: w.nextId++,
    kid,
    x,
    y,
    role: 'villager',
    hp: 10,
    maxHp: 10,
    hunger: 0,
    age: 16 + roll(w, 20),
    name: NAMES[roll(w, NAMES.length)],
    task: null,
    path: [],
    carrying: null,
    work: 0,
    color: k?.color ?? '#c47a3a',
    lx: x,
    ly: y,
    stuck: 0,
  };
  w.people.push(p);
  k.pop = w.people.filter((pp) => pp.kid === kid && pp.hp > 0).length;
  return p;
}

export function spawnWolf(w: World): void {
  // edge of map on land
  for (let a = 0; a < 30; a++) {
    const side = roll(w, 4);
    let x = 0, y = 0;
    if (side === 0) { x = roll(w, MAP_W); y = 1; }
    else if (side === 1) { x = roll(w, MAP_W); y = MAP_H - 2; }
    else if (side === 2) { x = 1; y = roll(w, MAP_H); }
    else { x = MAP_W - 2; y = roll(w, MAP_H); }
    if (w.terrain[idx(x, y)] === T.WATER) continue;
    w.wolves.push({
      id: w.nextId++,
      x: x + 0.5,
      y: y + 0.5,
      hp: 8,
      path: [],
      lx: x,
      ly: y,
      stuck: 0,
    });
    return;
  }
}

export function paint(w: World, x: number, y: number, t: Terrain): void {
  if (!inMap(x, y)) return;
  const i = idx(x, y);
  w.terrain[i] = t;
  if (t === T.FOREST) w.woodLeft[i] = 4;
  else w.woodLeft[i] = 0;
}

export function lightning(w: World, x: number, y: number): void {
  w.shake = 0.4;
  w.flash = 0.25;
  // damage nearby
  for (const p of w.people) {
    if (Math.hypot(p.x - x, p.y - y) < 2.5) {
      p.hp -= 8;
    }
  }
  for (const wolf of w.wolves) {
    if (Math.hypot(wolf.x - x, wolf.y - y) < 2.5) wolf.hp -= 12;
  }
  for (const b of w.buildings) {
    if (Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) < 2) {
      b.hp -= 30;
    }
  }
  // burn forest
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = (x | 0) + dx;
      const ny = (y | 0) + dy;
      if (!inMap(nx, ny)) continue;
      if (w.terrain[idx(nx, ny)] === T.FOREST) {
        w.terrain[idx(nx, ny)] = T.GRASS;
        w.woodLeft[idx(nx, ny)] = 0;
      }
    }
  }
  log(w, 'Lightning splits the sky.');
}

export function fertility(w: World, x: number, y: number): void {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nx = (x | 0) + dx;
      const ny = (y | 0) + dy;
      if (!inMap(nx, ny)) continue;
      const i = idx(nx, ny);
      if (w.terrain[i] === T.GRASS || w.terrain[i] === T.SAND) {
        w.terrain[i] = T.GRASS;
      }
      if (w.terrain[i] === T.GRASS && rng(w) > 0.6) {
        w.terrain[i] = T.FOREST;
        w.woodLeft[i] = 3;
      }
    }
  }
}

export function blight(w: World, x: number, y: number): void {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const nx = (x | 0) + dx;
      const ny = (y | 0) + dy;
      if (!inMap(nx, ny)) continue;
      const i = idx(nx, ny);
      if (w.terrain[i] === T.FARM || w.terrain[i] === T.FOREST) {
        w.terrain[i] = T.GRASS;
        w.woodLeft[i] = 0;
      }
    }
  }
  log(w, 'A blight settles on the land.');
}

export function quake(w: World, x: number, y: number): void {
  w.shake = 0.8;
  for (const b of w.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < 8 && (b.kind === 'wall' || b.kind === 'palisade' || b.kind === 'gate')) {
      b.hp -= 25 + roll(w, 20);
    }
  }
  log(w, 'The earth trembles.');
}

export function log(w: World, text: string, kid?: number): void {
  w.chronicle.unshift({ year: w.year, text, kid });
  if (w.chronicle.length > 80) w.chronicle.pop();
}

export function nearestTerrain(
  w: World,
  x: number,
  y: number,
  terrain: Terrain,
  maxR = 20
): { x: number; y: number } | null {
  const cx = x | 0;
  const cy = y | 0;
  for (let r = 0; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inMap(nx, ny)) continue;
        if (w.terrain[idx(nx, ny)] === terrain) {
          if (terrain === T.FOREST && w.woodLeft[idx(nx, ny)] <= 0) continue;
          return { x: nx, y: ny };
        }
      }
    }
  }
  return null;
}

export function pickAt(w: World, wx: number, wy: number): World['selected'] {
  const x = wx;
  const y = wy;
  // people first
  for (const p of w.people) {
    if (p.hp <= 0) continue;
    if (Math.hypot(p.x - x, p.y - y) < 0.55) return { type: 'person', id: p.id };
  }
  for (const wolf of w.wolves) {
    if (Math.hypot(wolf.x - x, wolf.y - y) < 0.55) return { type: 'wolf', id: wolf.id };
  }
  for (const b of w.buildings) {
    if (x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h) {
      return { type: 'building', id: b.id };
    }
  }
  // kingdom keep area
  for (const k of w.kingdoms) {
    if (Math.hypot(k.keepX + 1 - x, k.keepY + 1 - y) < 3) {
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
    return `${p.name} · ${p.role} · ${k?.name ?? '?'} · hp ${p.hp}/${p.maxHp} · hunger ${p.hunger | 0}`;
  }
  if (s.type === 'building') {
    const b = w.buildings.find((bb) => bb.id === s.id);
    if (!b) return '';
    return `${b.kind} · hp ${b.hp | 0}/${b.maxHp} · ${b.done ? 'done' : `build ${(b.progress * 100) | 0}%`}`;
  }
  if (s.type === 'wolf') {
    const wolf = w.wolves.find((ww) => ww.id === s.id);
    if (!wolf) return '';
    return `Wolf · hp ${wolf.hp}`;
  }
  if (s.type === 'kingdom') {
    const k = w.kingdoms.find((kk) => kk.id === s.id);
    if (!k) return '';
    const race = RACE_INFO[k.race ?? 'human']?.label ?? 'Human';
    const tax = ['none', 'low', 'normal', 'high'][k.tax ?? 1] ?? 'low';
    const ration = ['half', 'normal', 'extra'][k.rations ?? 1] ?? 'normal';
    let war = '';
    if (k.warTarget) {
      const foe = w.kingdoms.find((kk) => kk.id === k.warTarget);
      war = foe ? ` · WAR(${k.warGoal ?? 'raid'}) vs ${foe.name}` : ' · at war';
    } else {
      // top rival
      let topH = 0;
      let topName = '';
      for (const o of w.kingdoms) {
        if (o.id === k.id) continue;
        const h = k.hostility[o.id] ?? 0;
        if (h > topH) { topH = h; topName = o.name; }
      }
      if (topH >= 55) war = ` · rival ${topName} (${topH | 0})`;
      else if (topH >= 20 && topName) war = ` · vs ${topName} (${topH | 0})`;
    }
    return `${k.name} (${race}) · ${k.personality} · stage ${k.castleStage ?? 1} · pop ${k.pop} · P${(k.popularity|0)} · food ${k.food|0} · gold ${(k.gold|0)} · tax ${tax} · rations ${ration} · ${k.intent}${war}`;
  }
  return '';
}

export function saveWorld(w: World): string {
  // lightweight save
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
    w.terrain = new Uint8Array(d.terrain);
    w.woodLeft = new Uint8Array(d.woodLeft);
    w.buildings = d.buildings;
    w.people = d.people;
    w.wolves = d.wolves;
    w.kingdoms = d.kingdoms;
    // Migrate older saves missing economy / race fields
    for (const k of w.kingdoms) {
      if (!k.race) k.race = RACES[k.id % RACES.length];
      if (k.popularity == null) k.popularity = k.morale ?? 60;
      if (k.tax == null) k.tax = 1;
      if (k.rations == null) k.rations = 1;
      if (k.gold == null) k.gold = 10;
      if (k.castleStage == null) k.castleStage = k.secure ? 2 : 1;
    }
    w.nextId = d.nextId;
    w.tick = d.tick;
    w.year = d.year;
    w.season = d.season;
    w.chronicle = d.chronicle;
    w.laws = d.laws;
    w.favorites = d.favorites;
    return w;
  } catch {
    return null;
  }
}
