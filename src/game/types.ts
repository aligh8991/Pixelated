/** Pixelated — core types (micro/free-pixel overhaul) */

export const MAP_W = 192;
export const MAP_H = 192;
/** Logical cell size in screen pixels at zoom 1 */
export const TILE = 16;
/** Character draw height in pixels */
export const CHAR_H = 14;
export const YEAR = 48;
export const TICK_DT = 0.1;

export type Terrain = 0 | 1 | 2 | 3 | 4 | 5;
export const T = {
  WATER: 0 as Terrain,
  SAND: 1 as Terrain,
  GRASS: 2 as Terrain,
  FOREST: 3 as Terrain,
  ROCK: 4 as Terrain,
  FARM: 5 as Terrain,
};

export type Role = 'villager' | 'farmer' | 'woodcutter' | 'mason' | 'spear' | 'archer' | 'rammer';
export type TaskKind =
  | 'idle' | 'chop' | 'haul' | 'farm' | 'build' | 'quarry'
  | 'guard' | 'hunt' | 'march' | 'attack' | 'repair' | 'sally';

export type BKind =
  | 'keep' | 'house' | 'stockpile' | 'granary' | 'farm'
  | 'palisade' | 'wall' | 'gate' | 'tower' | 'quarry'
  | 'ram' | 'ladder' | 'catapult' | 'banner' | 'grave' | 'ruin';

/** Footprint in cells [w, h] */
export const BSIZE: Record<BKind, [number, number]> = {
  keep: [4, 4],
  house: [2, 2],
  stockpile: [2, 2],
  granary: [2, 2],
  farm: [2, 2],
  palisade: [1, 1],
  wall: [1, 1],
  gate: [2, 1],
  tower: [2, 2],
  quarry: [2, 2],
  ram: [2, 1],
  ladder: [1, 1],
  catapult: [2, 2],
  banner: [1, 1],
  grave: [1, 1],
  ruin: [2, 2],
};

export type Race = 'human' | 'elf' | 'orc' | 'dwarf';

export const RACE_INFO: Record<
  Race,
  { label: string; farm: number; wood: number; mine: number; wall: number; archer: number; melee: number; popNeed: number }
> = {
  human: { label: 'Human', farm: 1, wood: 1, mine: 1, wall: 1, archer: 1, melee: 1, popNeed: 1 },
  elf: { label: 'Elf', farm: 0.9, wood: 1.25, mine: 0.85, wall: 0.9, archer: 1.35, melee: 0.9, popNeed: 1.05 },
  orc: { label: 'Orc', farm: 0.95, wood: 1, mine: 1, wall: 0.95, archer: 0.85, melee: 1.3, popNeed: 0.75 },
  dwarf: { label: 'Dwarf', farm: 0.9, wood: 0.95, mine: 1.35, wall: 1.3, archer: 0.9, melee: 1.1, popNeed: 1 },
};

export interface Task {
  kind: TaskKind;
  tx: number;
  ty: number;
  targetId?: number;
  progress?: number;
  work?: number;
}

export interface Person {
  id: number;
  kid: number;
  x: number;
  y: number;
  role: Role;
  hp: number;
  maxHp: number;
  hunger: number;
  age: number;
  name: string;
  task: Task | null;
  path: { x: number; y: number }[];
  carrying: { wood?: number; stone?: number; food?: number } | null;
  work: number;
  towerId?: number;
  color: string;
  lx: number;
  ly: number;
  stuck: number;
  /** Walk anim frame 0..3 */
  frame: number;
  facing: 1 | -1;
}

export interface Wolf {
  id: number;
  x: number;
  y: number;
  hp: number;
  targetId?: number;
  path: { x: number; y: number }[];
  lx: number;
  ly: number;
  stuck: number;
  frame: number;
}

export interface Building {
  id: number;
  kid: number;
  kind: BKind;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  progress: number;
  upgrading?: boolean;
  workerId?: number;
  done: boolean;
}

export type Personality = 'turtle' | 'raider' | 'farmer' | 'proud';
export type Relation = 'ally' | 'peace' | 'rival' | 'war';

export function relationOf(hostility: number, atWar: boolean): Relation {
  if (atWar) return 'war';
  if (hostility < 20) return 'ally';
  if (hostility < 45) return 'peace';
  if (hostility < 70) return 'rival';
  return 'war';
}

export interface Kingdom {
  id: number;
  name: string;
  color: string;
  banner: string;
  race: Race;
  keepX: number;
  keepY: number;
  wood: number;
  stone: number;
  food: number;
  gold: number;
  popularity: number;
  tax: number;
  rations: number;
  morale: number;
  castleStage: number;
  personality: Personality;
  hostility: Record<number, number>;
  warTarget?: number;
  warGoal?: 'raid' | 'conquer';
  intent: string;
  pop: number;
  deaths: number;
  births: number;
  secure: boolean;
  wallPlan: { x: number; y: number; kind: BKind }[];
  heir?: string;
  lord: string;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  dmg: number;
  fromKid: number;
  kind: 'arrow' | 'boulder';
}

export interface ChronicleEntry {
  year: number;
  text: string;
  kid?: number;
}

export type Tool =
  | 'pan' | 'paint' | 'sow' | 'seed' | 'lightning' | 'fertility'
  | 'inspire' | 'fear' | 'blight' | 'fire' | 'rain' | 'quake'
  | 'spark' | 'truce' | 'gift' | 'inspect';

export interface World {
  seed: number;
  rngState: number;
  terrain: Uint8Array;
  woodLeft: Uint8Array;
  occ: Int32Array;
  buildings: Building[];
  people: Person[];
  wolves: Wolf[];
  projectiles: Projectile[];
  kingdoms: Kingdom[];
  nextId: number;
  tick: number;
  year: number;
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  speed: number;
  selected: { type: 'person' | 'building' | 'wolf' | 'kingdom' | null; id: number };
  tool: Tool;
  paintTerrain: Terrain;
  chronicle: ChronicleEntry[];
  camera: { x: number; y: number; zoom: number };
  shake: number;
  flash: number;
  paused: boolean;
  laws: {
    hunger: boolean;
    aging: boolean;
    beasts: boolean;
    sieges: boolean;
    seasons: boolean;
  };
  favorites: number[];
}

export function inMap(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

export function idx(x: number, y: number): number {
  return (y | 0) * MAP_W + (x | 0);
}

/** Soft WorldBox-ish palette */
export const PAL = {
  deepWater: '#1a3a5c',
  water: '#2a6a9a',
  waterHi: '#3a8aba',
  sand: '#c2b280',
  sandHi: '#d4c49a',
  grass: '#4a8a4a',
  grassHi: '#5a9a5a',
  grassDark: '#3a6a3a',
  forest: '#2d5a2d',
  forestHi: '#3d7a3d',
  rock: '#6a6a6a',
  rockHi: '#8a8a8a',
  farm: '#8a9a3a',
  farmHi: '#aaba4a',
  skin: '#e0b090',
  skinDark: '#c09070',
  wood: '#6b4423',
  woodHi: '#8b5a2b',
  stone: '#8a8a92',
  stoneDark: '#5a5a62',
  roof: '#8a3a3a',
  roofBlue: '#3a5a8a',
  roofGreen: '#3a7a4a',
  banner: '#c0a040',
};
