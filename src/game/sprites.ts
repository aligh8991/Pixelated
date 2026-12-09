/** Sprite loader for approved art sheets */

export type SpriteKey =
  | 'hut' | 'keep' | 'palisade' | 'wall' | 'gate' | 'farm' | 'stockpile'
  | 'unit_civilian' | 'unit_farmer' | 'unit_mason' | 'unit_woodcutter' | 'unit_spear' | 'unit_archer'
  | 'tree_0' | 'tree_1' | 'tree_2' | 'tree_3'
  | 'tree_m0' | 'tree_m1' | 'tree_m2' | 'tree_m3' | 'tree_m4'
  | 'tree_s0' | 'tree_s1'
  | 'banner' | 'rocks';

const FILES: SpriteKey[] = [
  'hut', 'keep', 'palisade', 'wall', 'gate', 'farm', 'stockpile',
  'unit_civilian', 'unit_farmer', 'unit_mason', 'unit_woodcutter', 'unit_spear', 'unit_archer',
  'tree_0', 'tree_1', 'tree_2', 'tree_3',
  'tree_m0', 'tree_m1', 'tree_m2', 'tree_m3', 'tree_m4',
  'tree_s0', 'tree_s1',
  'banner', 'rocks',
];

const images = new Map<SpriteKey, HTMLImageElement>();
let loaded = 0;
let failed = 0;
let ready = false;
const waiters: Array<() => void> = [];

export function loadSprites(): Promise<void> {
  if (ready) return Promise.resolve();
  return new Promise((resolve) => {
    waiters.push(resolve);
    if (images.size > 0) return; // already loading
    for (const key of FILES) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        images.set(key, img);
        loaded++;
        checkDone();
      };
      img.onerror = () => {
        failed++;
        checkDone();
      };
      // Vite serves public/ at root
      img.src = `./sprites/${key}.png`;
    }
  });
}

function checkDone(): void {
  if (loaded + failed >= FILES.length) {
    ready = true;
    for (const w of waiters) w();
    waiters.length = 0;
  }
}

export function spritesReady(): boolean {
  return ready;
}

export function getSprite(key: SpriteKey): HTMLImageElement | null {
  return images.get(key) ?? null;
}

/** Draw sprite bottom-centered at (cx, cy) with target height */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  key: SpriteKey,
  cx: number,
  cy: number,
  targetH: number,
  opts?: { flip?: boolean; alpha?: number }
): boolean {
  const img = images.get(key);
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const scale = targetH / img.naturalHeight;
  const w = img.naturalWidth * scale;
  const h = targetH;
  const x = cx - w / 2;
  const y = cy - h;
  ctx.save();
  if (opts?.alpha != null) ctx.globalAlpha = opts.alpha;
  if (opts?.flip) {
    ctx.translate(cx, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, y, w, h);
  } else {
    ctx.drawImage(img, x, y, w, h);
  }
  ctx.restore();
  return true;
}

export function roleToSprite(role: string): SpriteKey {
  switch (role) {
    case 'farmer': return 'unit_farmer';
    case 'mason': return 'unit_mason';
    case 'woodcutter': return 'unit_woodcutter';
    case 'spear':
    case 'rammer': return 'unit_spear';
    case 'archer': return 'unit_archer';
    default: return 'unit_civilian';
  }
}

export function buildingToSprite(kind: string): SpriteKey | null {
  switch (kind) {
    case 'keep':
    case 'banner': return 'keep';
    case 'palisade': return 'palisade';
    case 'wall':
    case 'tower': return 'wall';
    case 'gate': return 'gate';
    case 'farm': return 'farm';
    case 'stockpile':
    case 'quarry': return 'stockpile';
    default: return 'hut';
  }
}

export function treeSprite(variant: number): SpriteKey {
  const trees: SpriteKey[] = ['tree_0', 'tree_1', 'tree_2', 'tree_3', 'tree_m0', 'tree_m1', 'tree_m2'];
  return trees[variant % trees.length];
}
