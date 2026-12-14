/** WorldBox-like free-pixel procedural sprites */

import { PAL, type Race, type Role, type BKind, CHAR_H } from './types';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

function px(g: CanvasRenderingContext2D, x: number, y: number, col: string, w = 1, h = 1) {
  g.fillStyle = col;
  g.fillRect(x | 0, y | 0, w, h);
}

/** Soft circle-ish blob */
function blob(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string) {
  g.fillStyle = col;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r + r * 0.2) g.fillRect((cx + x) | 0, (cy + y) | 0, 1, 1);
    }
  }
}

export function makePersonStrip(role: Role, race: Race, teamColor: string): HTMLCanvasElement {
  const fw = 12;
  const fh = 16;
  const { c, g } = canvas(fw * 4, fh);

  const skin =
    race === 'orc' ? '#6a9a4a' :
    race === 'elf' ? '#f2d2b0' :
    race === 'dwarf' ? '#d4a882' : '#e8c4a0';
  const skinD =
    race === 'orc' ? '#4a7a30' : '#c4a080';
  const bodyH = race === 'dwarf' ? 5 : race === 'orc' ? 7 : 6;
  const headR = race === 'dwarf' ? 2 : 3;

  for (let f = 0; f < 4; f++) {
    const ox = f * fw;
    const bob = f === 1 || f === 3 ? 1 : 0;
    const legA = bob;
    const legB = 1 - bob;

    // soft shadow
    px(g, ox + 3, fh - 2, 'rgba(0,0,0,0.2)', 6, 1);

    // legs
    px(g, ox + 4, 10 + legA, '#2a2a38', 2, 4);
    px(g, ox + 7, 10 + legB, '#2a2a38', 2, 4);

    // body
    const tunic =
      role === 'spear' || role === 'archer' ? teamColor :
      role === 'farmer' ? '#6a8a40' :
      role === 'woodcutter' ? '#5a4a30' :
      role === 'mason' ? '#6a6a70' : '#4a5a68';
    px(g, ox + 3, 7, tunic, 6, bodyH);
    if (role === 'spear' || role === 'archer') {
      px(g, ox + 4, 8, '#b8b8c0', 4, 2); // armor
    }

    // head
    const hy = race === 'dwarf' ? 4 : 3;
    blob(g, ox + 6, hy + 1, headR, skin);
    px(g, ox + 5, hy + 1, '#1a1a1a', 1, 1);
    px(g, ox + 7, hy + 1, '#1a1a1a', 1, 1);

    if (race === 'elf') {
      px(g, ox + 2, hy + 1, skin, 1, 2);
      px(g, ox + 9, hy + 1, skin, 1, 2);
    }
    if (race === 'dwarf') {
      px(g, ox + 4, hy + 3, '#6a3a18', 4, 2);
    }
    if (race === 'orc') {
      px(g, ox + 3, hy + 2, skinD, 1, 1);
      px(g, ox + 8, hy + 2, skinD, 1, 1);
    }

    // helm
    if (role === 'spear' || role === 'archer') {
      px(g, ox + 3, hy - 1, '#7a7a88', 6, 2);
      px(g, ox + 5, hy - 2, '#7a7a88', 2, 1);
    }

    // weapons
    if (role === 'spear') {
      px(g, ox + 10, hy - 1, '#a0a0a8', 1, 10);
      px(g, ox + 9, hy - 1, '#c8c8d0', 2, 1);
    }
    if (role === 'archer') {
      px(g, ox + 1, hy + 2, '#6b4423', 1, 7);
      px(g, ox + 0, hy + 3, '#8b5a2b', 1, 5);
    }
    if (role === 'farmer') px(g, ox + 10, 8, '#6b4423', 1, 6);
    if (role === 'woodcutter') {
      px(g, ox + 9, 8, '#4a4a52', 2, 2);
      px(g, ox + 10, 10, '#6b4423', 1, 4);
    }
  }
  return c;
}

export function makeWolfStrip(): HTMLCanvasElement {
  const fw = 14;
  const fh = 10;
  const { c, g } = canvas(fw * 4, fh);
  for (let f = 0; f < 4; f++) {
    const ox = f * fw;
    const bob = f % 2;
    px(g, ox + 3, 4 + bob, '#5a5a64', 8, 3);
    px(g, ox + 9, 2 + bob, '#5a5a64', 4, 4);
    px(g, ox + 12, 3 + bob, '#3a3a44', 2, 2);
    px(g, ox + 10, 2 + bob, '#e8e8e8', 1, 1);
    px(g, ox + 4, 7 + bob, '#3a3a44', 2, 2);
    px(g, ox + 8, 7 + (1 - bob), '#3a3a44', 2, 2);
    px(g, ox + 2, 5 + bob, '#5a5a64', 2, 2); // tail
  }
  return c;
}

export function makeBuilding(kind: BKind, teamColor: string, scale = 16): HTMLCanvasElement {
  const sizes: Record<string, [number, number]> = {
    keep: [4, 4], house: [2, 2], stockpile: [2, 2], granary: [2, 2], farm: [2, 2],
    tower: [2, 2], quarry: [2, 2], catapult: [2, 2], gate: [2, 1], ram: [2, 1],
    palisade: [1, 1], wall: [1, 1], banner: [1, 1], grave: [1, 1], ruin: [2, 2], ladder: [1, 1],
  };
  const [cw, ch] = sizes[kind] || [1, 1];
  const w = cw * scale;
  const h = ch * scale;
  const { c, g } = canvas(w, h);

  if (kind === 'keep') {
    // stone body
    px(g, 4, h * 0.35, '#8a8a94', w - 8, h * 0.65);
    px(g, 6, h * 0.4, '#6a6a74', w - 12, 6);
    // corner towers
    for (const tx of [2, w - scale + 2]) {
      px(g, tx, h * 0.2, '#8a8a94', scale - 4, h * 0.55);
      px(g, tx + 2, h * 0.15, teamColor, scale - 8, 8);
      // crenellations
      for (let i = 0; i < 3; i++) px(g, tx + 2 + i * 4, h * 0.12, '#8a8a94', 3, 5);
    }
    // main roof
    px(g, scale * 0.6, h * 0.18, teamColor, w - scale * 1.2, h * 0.2);
    px(g, scale * 0.8, h * 0.12, '#c0a040', w - scale * 1.6, 5);
    // door
    px(g, w / 2 - 5, h - 14, '#3a2818', 10, 14);
    px(g, w / 2 - 1, h - 8, '#c0a040', 2, 2);
    // windows
    px(g, scale + 6, h * 0.48, '#1a2838', 5, 5);
    px(g, w - scale - 11, h * 0.48, '#1a2838', 5, 5);
  } else if (kind === 'house') {
    // cottage WorldBox style
    px(g, 2, h * 0.42, '#7a5a3a', w - 4, h * 0.58);
    // A-frame roof
    for (let row = 0; row < h * 0.4; row++) {
      const inset = ((h * 0.4 - row) / (h * 0.4)) * (w * 0.15);
      px(g, inset, h * 0.12 + row, teamColor, w - inset * 2, 1);
    }
    px(g, 1, h * 0.12, '#a8b4c4', w - 2, h * 0.28);
    px(g, w / 2 - 3, h - 12, '#2a1a10', 6, 12);
    px(g, 5, h * 0.55, '#1a2838', 3, 3);
  } else if (kind === 'stockpile') {
    px(g, 1, h * 0.45, '#6b4423', w - 2, h * 0.55);
    px(g, 3, h * 0.35, '#8b5a2b', w - 6, 5);
    px(g, 4, h * 0.55, '#5a3a18', 5, 5);
    px(g, w - 12, h * 0.58, '#8a8a90', 6, 6);
  } else if (kind === 'granary') {
    px(g, 2, h * 0.28, '#7a5a3a', w - 4, h * 0.72);
    px(g, 0, h * 0.18, teamColor, w, h * 0.18);
    px(g, 5, h * 0.45, '#d4b050', 8, 8);
  } else if (kind === 'farm') {
    px(g, 0, h * 0.55, '#6a7a30', w, h * 0.45);
    for (let i = 0; i < cw * 4; i++) {
      px(g, 2 + i * 4, h * 0.35, '#d4c060', 2, h * 0.4);
    }
  } else if (kind === 'tower') {
    px(g, 4, h * 0.2, '#8a8a94', w - 8, h * 0.8);
    px(g, 2, h * 0.08, teamColor, w - 4, h * 0.18);
    for (let i = 0; i < 4; i++) px(g, 3 + i * 5, h * 0.04, '#8a8a94', 3, 6);
    px(g, 6, h * 0.4, '#1a2838', 4, 4);
    px(g, w - 10, h * 0.4, '#1a2838', 4, 4);
  } else if (kind === 'wall') {
    px(g, 0, 2, '#8a8a94', w, h - 2);
    px(g, 0, 0, '#9a9aa4', w, 4);
    for (let i = 0; i < 2; i++) px(g, 2 + i * 8, 0, '#8a8a94', 4, 3);
  } else if (kind === 'palisade') {
    for (let i = 0; i < 4; i++) {
      px(g, 1 + i * 4, 0, '#6b4423', 3, h);
      px(g, 2 + i * 4, 0, '#8b5a2b', 1, 3);
    }
  } else if (kind === 'gate') {
    px(g, 0, 0, '#8a8a94', w, h);
    px(g, w * 0.22, 3, '#3a2818', w * 0.56, h - 3);
    px(g, w * 0.45, h * 0.4, '#c0a040', 3, 3);
  } else if (kind === 'quarry') {
    px(g, 0, h * 0.35, '#6a6a6a', w, h * 0.65);
    px(g, 3, h * 0.2, '#8a8a8a', w - 6, h * 0.3);
  } else if (kind === 'ram') {
    px(g, 0, h * 0.35, '#6b4423', w, h * 0.45);
    px(g, w - 8, h * 0.15, '#4a4a52', 8, h * 0.7);
  } else if (kind === 'catapult') {
    px(g, 2, h * 0.55, '#6b4423', w - 4, h * 0.4);
    px(g, w * 0.35, h * 0.2, '#8b5a2b', 3, h * 0.5);
    px(g, w * 0.25, h * 0.12, '#5a5a62', 10, 5);
  } else if (kind === 'banner') {
    px(g, w / 2 - 1, 1, '#6b4423', 2, h - 1);
    px(g, w / 2 + 1, 2, teamColor, w / 2 - 2, h * 0.45);
  } else if (kind === 'grave' || kind === 'ruin') {
    px(g, 2, h * 0.3, '#5a5a62', w - 4, h * 0.7);
  } else {
    px(g, 1, 1, '#6b4423', w - 2, h - 2);
  }
  return c;
}

/** Soft clump tree (WorldBox-like) */
export function makeTree(variant = 0): HTMLCanvasElement {
  const s = 20;
  const { c, g } = canvas(s, s + 6);
  // trunk
  px(g, 8, 14, '#5a3a18', 3, 10);
  px(g, 9, 14, '#6b4423', 1, 8);
  // soft canopy blobs
  const greens = ['#2d6a2d', '#3a8a3a', '#4a9a4a'];
  blob(g, 10, 8, 7 + (variant % 2), greens[variant % 3]);
  blob(g, 7, 10, 5, greens[(variant + 1) % 3]);
  blob(g, 13, 10, 5, greens[(variant + 2) % 3]);
  blob(g, 10, 5, 4, '#5aaa5a');
  return c;
}

const personCache = new Map<string, HTMLCanvasElement>();
const buildCache = new Map<string, HTMLCanvasElement>();
const treeCache: HTMLCanvasElement[] = [];
let wolfStrip: HTMLCanvasElement | null = null;

export function personSprite(role: Role, race: Race, color: string): HTMLCanvasElement {
  const key = `${role}:${race}:${color}`;
  let s = personCache.get(key);
  if (!s) {
    s = makePersonStrip(role, race, color);
    personCache.set(key, s);
  }
  return s;
}

export function buildingSprite(kind: BKind, color: string): HTMLCanvasElement {
  const key = `${kind}:${color}`;
  let s = buildCache.get(key);
  if (!s) {
    s = makeBuilding(kind, color, 16);
    buildCache.set(key, s);
  }
  return s;
}

export function wolfSprite(): HTMLCanvasElement {
  if (!wolfStrip) wolfStrip = makeWolfStrip();
  return wolfStrip;
}

export function treeSprite(variant = 0): HTMLCanvasElement {
  if (!treeCache[variant]) treeCache[variant] = makeTree(variant);
  return treeCache[variant];
}

export function clearSpriteCache() {
  personCache.clear();
  buildCache.clear();
  treeCache.length = 0;
  wolfStrip = null;
}
