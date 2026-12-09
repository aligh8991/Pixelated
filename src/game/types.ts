/** Pixelated — core types */

export const MAP_W = 96;
export const MAP_H = 96;
export const TILE = 32; // finer pixels for WorldBox-like detail
export const CHAR_SIZE = 8; // half-size characters (was 16)
export const YEAR = 48; // ticks per year
export const TICK_DT = 0.1;

export type Terrain = 0 | 1 | 2 | 3 | 4 | 5; // water, sand, grass, forest, rock, farm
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
  | 'idle'
  | 'chop'
  | 'haul'
  | 'farm'
  | 'build'
  | 'quarry'
  | 'guard'
  | 'hunt'
  | 'march'
  | 'attack'
  | 'repair'
  | 'sally';

export type BKind =
  | 'keep'
  | 'stockpile'
  | 'farm'
  | 'palisade'
  | 'wall'
  | 'gate'
  | 'tower'
  | 'quarry'
  | 'ram'
  | 'ladder'
  | 'catapult'
  | 'banner'
  | 'grave'
  | 'ruin';

export interface Task {
  kind: TaskKind;
  tx: number;
  ty: number;
  targetId?: number;
  progress?: number;
  work?: number; // sentinel: -1 = done labor this visit
}

export interface Person {
  id: number;
  kid: number; // kingdom id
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
  progress: number; // 0..1 construction
  upgrading?: boolean;
  workerId?: number;
  done: boolean;
}

export type Personality = 'turtle' | 'raider' | 'farmer' | 'proud';

export interface Kingdom {
  id: number;
  name: string;
  color: string;
  banner: string;
  keepX: number;
  keepY: number;
  wood: number;
  stone: number;
  food: number;
  morale: number;
  personality: Personality;
  hostility: Record<number, number>; // otherKid -> hostility 0..100
  warTarget?: number;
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
  | 'pan'
  | 'paint'
  | 'sow'
  | 'seed'
  | 'lightning'
  | 'fertility'
  | 'inspire'
  | 'fear'
  | 'blight'
  | 'fire'
  | 'rain'
  | 'quake'
  | 'spark'
  | 'truce'
  | 'gift'
  | 'inspect';

export interface World {
  seed: number;
  rngState: number;
  terrain: Uint8Array;
  woodLeft: Uint8Array;
  occ: Int32Array; // entity occupancy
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
  favorites: number[]; // kingdom ids
}

export function inMap(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

export function idx(x: number, y: number): number {
  return y * MAP_W + x;
}
