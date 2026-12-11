/**
 * MiniWorldSprites integration
 * Character sheets: 16x16 frames, 5 cols
 *   typical rows: down walk, up walk, side walk, ...
 * Buildings/nature: small 16/32 tiles on sheets
 */

export type ColorName = 'Red' | 'Lime' | 'Cyan' | 'Purple';

const COLORS: ColorName[] = ['Red', 'Lime', 'Cyan', 'Purple'];

type Sheet = {
  img: HTMLImageElement;
  fw: number;
  fh: number;
  cols: number;
  rows: number;
};

const sheets = new Map<string, Sheet>();
let ready = false;
let loading = false;
const waiters: Array<() => void> = [];

function add(path: string, key: string, fw: number, fh: number): void {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const cols = Math.max(1, Math.floor(img.naturalWidth / fw));
    const rows = Math.max(1, Math.floor(img.naturalHeight / fh));
    sheets.set(key, { img, fw, fh, cols, rows });
    check();
  };
  img.onerror = () => check();
  img.src = path;
}

let pending = 0;
function check(): void {
  pending--;
  if (pending <= 0) {
    ready = true;
    for (const w of waiters) w();
    waiters.length = 0;
  }
}

export function loadSprites(): Promise<void> {
  if (ready) return Promise.resolve();
  if (loading) return new Promise((r) => waiters.push(r));
  loading = true;

  const jobs: Array<[string, string, number, number]> = [];

  // Workers 16x16
  for (const c of COLORS) {
    jobs.push([`./sprites/mw/workers/Farmer${c}.png`, `worker_${c}`, 16, 16]);
  }
  // Melee / ranged
  for (const c of COLORS) {
    jobs.push([`./sprites/mw/melee/Spearman${c}.png`, `spear_${c}`, 16, 16]);
    jobs.push([`./sprites/mw/melee/Swordsman${c}.png`, `sword_${c}`, 16, 16]);
    jobs.push([`./sprites/mw/melee/Axeman${c}.png`, `axe_${c}`, 16, 16]);
    jobs.push([`./sprites/mw/ranged/Bowman${c}.png`, `bow_${c}`, 16, 16]);
  }

  // Buildings — keep is 32x32 cells on 96x64 sheet
  jobs.push(['./sprites/mw/buildings/Keep.png', 'keep_wood', 32, 32]);
  jobs.push(['./sprites/mw/buildings/Huts.png', 'huts_wood', 16, 16]);
  jobs.push(['./sprites/mw/buildings/Houses.png', 'houses_wood', 16, 32]);
  jobs.push(['./sprites/mw/buildings/Tower.png', 'tower_wood', 16, 32]);
  jobs.push(['./sprites/mw/buildings/Resources.png', 'resources_wood', 16, 16]);
  jobs.push(['./sprites/mw/buildings/Barracks.png', 'barracks_wood', 32, 16]);
  jobs.push(['./sprites/mw/buildings/Workshops.png', 'workshop_wood', 16, 16]);

  for (const c of COLORS) {
    jobs.push([`./sprites/mw/buildings/${c}Keep.png`, `keep_${c}`, 32, 32]);
    jobs.push([`./sprites/mw/buildings/${c}Huts.png`, `huts_${c}`, 16, 16]);
    jobs.push([`./sprites/mw/buildings/${c}Houses.png`, `houses_${c}`, 16, 32]);
    jobs.push([`./sprites/mw/buildings/${c}Tower.png`, `tower_${c}`, 16, 32]);
    jobs.push([`./sprites/mw/buildings/${c}Resources.png`, `resources_${c}`, 16, 16]);
  }

  // Nature
  jobs.push(['./sprites/mw/nature/Trees.png', 'trees', 16, 16]);
  jobs.push(['./sprites/mw/nature/PineTrees.png', 'pines', 16, 16]);
  jobs.push(['./sprites/mw/nature/Wheatfield.png', 'wheat', 16, 16]);
  jobs.push(['./sprites/mw/nature/Rocks.png', 'rocks', 16, 16]);
  jobs.push(['./sprites/mw/nature/DeadTrees.png', 'deadtrees', 16, 16]);

  // Ground
  jobs.push(['./sprites/mw/ground/Grass.png', 'grass', 16, 16]);
  jobs.push(['./sprites/mw/ground/TexturedGrass.png', 'grass2', 16, 16]);
  jobs.push(['./sprites/mw/ground/Shore.png', 'shore', 16, 16]);

  // Animals / walls
  jobs.push(['./sprites/mw/animals/Boar.png', 'boar', 16, 16]);
  jobs.push(['./sprites/mw/animals/Sheep.png', 'sheep', 16, 16]);
  jobs.push(['./sprites/mw/walls/SpearWall.png', 'spearwall', 16, 16]);

  pending = jobs.length;
  for (const [path, key, fw, fh] of jobs) add(path, key, fw, fh);

  return new Promise((r) => waiters.push(r));
}

export function spritesReady(): boolean {
  return ready;
}

export function kingdomColorName(kid: number): ColorName {
  return COLORS[((kid % COLORS.length) + COLORS.length) % COLORS.length];
}

/** Direction: 0 down, 1 up, 2 left/right (side) — matches typical sheet rows */
export function dirFromDelta(dx: number, dy: number): { row: number; flip: boolean } {
  if (Math.abs(dx) > Math.abs(dy)) {
    return { row: 2, flip: dx < 0 }; // side, flip if left
  }
  if (dy < 0) return { row: 1, flip: false }; // up
  return { row: 0, flip: false }; // down
}

function getSheet(key: string): Sheet | null {
  return sheets.get(key) ?? null;
}

/** Draw a frame from a sheet. col/row are frame indices. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  key: string,
  col: number,
  row: number,
  dx: number,
  dy: number,
  scale: number,
  flip = false
): boolean {
  const s = getSheet(key);
  if (!s || !s.img.complete || s.img.naturalWidth === 0) return false;
  const c = ((col % s.cols) + s.cols) % s.cols;
  const r = Math.min(row, s.rows - 1);
  const sx = c * s.fw;
  const sy = r * s.fh;
  const dw = s.fw * scale;
  const dh = s.fh * scale;
  ctx.save();
  if (flip) {
    ctx.translate(dx + dw / 2, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(s.img, sx, sy, s.fw, s.fh, -dw / 2, 0, dw, dh);
  } else {
    ctx.drawImage(s.img, sx, sy, s.fw, s.fh, dx, dy, dw, dh);
  }
  ctx.restore();
  return true;
}

/** Character: animated walk. timeMs drives frame. */
export function drawUnit(
  ctx: CanvasRenderingContext2D,
  role: string,
  color: ColorName,
  cx: number,
  cy: number,
  scale: number,
  dirRow: number,
  flip: boolean,
  timeMs: number,
  moving: boolean
): boolean {
  let key = `worker_${color}`;
  if (role === 'spear' || role === 'rammer') key = `spear_${color}`;
  else if (role === 'archer') key = `bow_${color}`;
  else if (role === 'mason' || role === 'woodcutter') key = `axe_${color}`;
  else if (role === 'farmer') key = `worker_${color}`;
  else key = `worker_${color}`;

  // Prefer sword for generic military fallback
  if (!getSheet(key)) {
    key = `sword_${color}`;
  }
  if (!getSheet(key)) {
    key = `worker_${color}`;
  }

  const s = getSheet(key);
  if (!s) return false;

  // Walk cycle across columns; idle = col 0
  const frame = moving ? Math.floor(timeMs / 120) % Math.min(4, s.cols) : 0;
  const row = Math.min(dirRow, s.rows - 1);
  const dw = s.fw * scale;
  const dh = s.fh * scale;
  // Anchor bottom-center at (cx, cy)
  return drawFrame(ctx, key, frame, row, cx - dw / 2, cy - dh, scale, flip);
}

export function drawBuildingSprite(
  ctx: CanvasRenderingContext2D,
  kind: string,
  color: ColorName,
  cx: number,
  cy: number,
  targetH: number,
  variant = 0
): boolean {
  let key = 'keep_wood';
  let cell = 32;
  if (kind === 'keep' || kind === 'banner') {
    key = getSheet(`keep_${color}`) ? `keep_${color}` : 'keep_wood';
    cell = 32;
  } else if (kind === 'tower') {
    key = getSheet(`tower_${color}`) ? `tower_${color}` : 'tower_wood';
    cell = 16;
  } else if (kind === 'stockpile' || kind === 'quarry' || kind === 'granary') {
    key = getSheet(`resources_${color}`) ? `resources_${color}` : 'resources_wood';
    cell = 16;
  } else if (kind === 'farm') {
    key = 'wheat';
    cell = 16;
  } else if (kind === 'palisade' || kind === 'wall' || kind === 'gate') {
    key = 'spearwall';
    cell = 16;
  } else {
    // small hut / house
    key = getSheet(`huts_${color}`) ? `huts_${color}` : 'huts_wood';
    cell = 16;
  }

  const s = getSheet(key);
  if (!s) return false;
  const col = variant % s.cols;
  const row = kind === 'keep' || kind === 'banner' ? (variant % s.rows) : 0;
  const scale = targetH / s.fh;
  const dw = s.fw * scale;
  const dh = s.fh * scale;
  return drawFrame(ctx, key, col, row, cx - dw / 2, cy - dh, scale, false);
}

export function drawTreeSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  variant: number
): boolean {
  const key = variant % 2 === 0 ? 'trees' : 'pines';
  const s = getSheet(key);
  if (!s) return false;
  const col = variant % s.cols;
  const dw = s.fw * scale;
  const dh = s.fh * scale;
  return drawFrame(ctx, key, col, 0, cx - dw / 2, cy - dh, scale, false);
}

export function drawBoar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  timeMs: number,
  flip: boolean
): boolean {
  const s = getSheet('boar');
  if (!s) return false;
  const frame = Math.floor(timeMs / 140) % Math.min(4, s.cols);
  const dw = s.fw * scale;
  const dh = s.fh * scale;
  return drawFrame(ctx, 'boar', frame, 0, cx - dw / 2, cy - dh, scale, flip);
}

/** Oriented wall segment: horizontal or vertical */
export function drawWallSegment(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vertical: boolean
): boolean {
  const s = getSheet('spearwall');
  if (!s) return false;
  const scale = Math.min(w, h) / s.fw;
  const cols = Math.max(1, Math.round(w / (s.fw * scale)));
  const rows = Math.max(1, Math.round(h / (s.fh * scale)));
  if (vertical) {
    for (let i = 0; i < rows; i++) {
      drawFrame(ctx, 'spearwall', i % s.cols, 0, x, y + i * s.fh * scale, scale, false);
    }
  } else {
    for (let i = 0; i < cols; i++) {
      // rotate-ish by flipping isn't enough; draw normal and accept horizontal stamp
      drawFrame(ctx, 'spearwall', i % s.cols, Math.min(1, s.rows - 1), x + i * s.fw * scale, y, scale, false);
    }
  }
  return true;
}
