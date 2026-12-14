/** Procedural micro/free-pixel sprites — no external sheets */

import { PAL, type Race, type Role, type BKind, CHAR_H } from './types';

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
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

/** 4-frame walk strip for a role/race. Returns canvas width = 4 * frameW */
export function makePersonStrip(role: Role, race: Race, teamColor: string): HTMLCanvasElement {
  const fw = 10;
  const fh = CHAR_H;
  const { c, g } = canvas(fw * 4, fh);

  const skin = race === 'orc' ? '#5a8a4a' : race === 'elf' ? '#f0d0b0' : race === 'dwarf' ? '#d0a080' : PAL.skin;
  const skinD = race === 'orc' ? '#3a6a2a' : PAL.skinDark;
  const bodyH = race === 'dwarf' ? 5 : race === 'orc' ? 7 : race === 'elf' ? 8 : 6;
  const headY = race === 'dwarf' ? 3 : 2;
  const legBase = headY + 3 + bodyH - 2;

  for (let f = 0; f < 4; f++) {
    const ox = f * fw;
    const legOff = f === 1 || f === 3 ? 1 : 0;
    const legOff2 = f === 1 || f === 3 ? 0 : 1;

    // legs
    px(g, ox + 3, legBase + legOff, '#2a2a3a', 2, 3);
    px(g, ox + 6, legBase + legOff2, '#2a2a3a', 2, 3);

    // body
    const tunic = role === 'spear' || role === 'archer' ? teamColor : role === 'farmer' ? '#6a8a3a' : '#4a5a6a';
    px(g, ox + 2, headY + 3, tunic, 6, bodyH);
    if (role === 'spear' || role === 'archer') {
      // simple armor highlight
      px(g, ox + 3, headY + 4, '#c0c0c8', 4, 2);
    }

    // head
    px(g, ox + 3, headY, skin, 4, 4);
    px(g, ox + 3, headY + 3, skinD, 4, 1);
    // eyes
    px(g, ox + 4, headY + 1, '#1a1a1a', 1, 1);
    px(g, ox + 6, headY + 1, '#1a1a1a', 1, 1);

    // race props
    if (race === 'elf') {
      px(g, ox + 2, headY + 1, skin, 1, 2); // ear
      px(g, ox + 7, headY + 1, skin, 1, 2);
    }
    if (race === 'dwarf') {
      px(g, ox + 3, headY + 3, '#6a3a1a', 4, 2); // beard
    }
    if (race === 'orc') {
      px(g, ox + 2, headY + 2, skinD, 1, 1);
      px(g, ox + 7, headY + 2, skinD, 1, 1);
    }

    // helmet / hat for military
    if (role === 'spear' || role === 'archer') {
      px(g, ox + 2, headY - 1, '#7a7a82', 6, 2);
      px(g, ox + 4, headY - 2, '#7a7a82', 2, 1);
    }

    // weapon
    if (role === 'spear') {
      px(g, ox + 8, headY, '#a0a0a8', 1, 8);
      px(g, ox + 7, headY, '#c0c0c8', 2, 1);
    }
    if (role === 'archer') {
      px(g, ox + 1, headY + 2, '#6b4423', 1, 6);
      px(g, ox + 0, headY + 3, '#8b5a2b', 1, 4);
    }
    if (role === 'farmer') {
      px(g, ox + 8, headY + 4, '#6b4423', 1, 5);
    }
    if (role === 'woodcutter') {
      px(g, ox + 8, headY + 3, '#4a4a52', 2, 2);
      px(g, ox + 8, headY + 5, '#6b4423', 1, 4);
    }
  }
  return c;
}

export function makeWolfStrip(): HTMLCanvasElement {
  const fw = 12;
  const fh = 8;
  const { c, g } = canvas(fw * 4, fh);
  for (let f = 0; f < 4; f++) {
    const ox = f * fw;
    const bob = f % 2;
    px(g, ox + 2, 3 + bob, '#5a5a62', 8, 3);
    px(g, ox + 1, 4 + bob, '#5a5a62', 2, 2);
    px(g, ox + 9, 2 + bob, '#5a5a62', 3, 3); // head
    px(g, ox + 11, 3 + bob, '#3a3a42', 2, 1); // snout
    px(g, ox + 10, 2 + bob, '#e0e0e0', 1, 1); // eye
    px(g, ox + 3, 6 + bob, '#3a3a42', 2, 2);
    px(g, ox + 7, 6 + (1 - bob), '#3a3a42', 2, 2);
  }
  return c;
}

/** Draw building into a canvas sized to footprint * scale */
export function makeBuilding(kind: BKind, teamColor: string, scale = 16): HTMLCanvasElement {
  const sizes: Record<string, [number, number]> = {
    keep: [4, 4],
    house: [2, 2],
    stockpile: [2, 2],
    granary: [2, 2],
    farm: [2, 2],
    tower: [2, 2],
    quarry: [2, 2],
    catapult: [2, 2],
    gate: [2, 1],
    ram: [2, 1],
    palisade: [1, 1],
    wall: [1, 1],
    banner: [1, 1],
    grave: [1, 1],
    ruin: [2, 2],
    ladder: [1, 1],
  };
  const [cw, ch] = sizes[kind] || [1, 1];
  const w = cw * scale;
  const h = ch * scale;
  const { c, g } = canvas(w, h);

  if (kind === 'keep') {
    // stone base
    px(g, 2, h * 0.35, PAL.stone, w - 4, h * 0.65);
    px(g, 4, h * 0.4, PAL.stoneDark, w - 8, h * 0.15);
    // towers at corners
    for (const [tx, ty] of [[0, 0.2], [w - scale, 0.2], [0, 0.55], [w - scale, 0.55]]) {
      px(g, tx as number, (ty as number) * h, PAL.stone, scale, h * 0.45);
      px(g, (tx as number) + 2, (ty as number) * h - 4, teamColor, scale - 4, 6);
    }
    // main roof
    px(g, scale * 0.5, h * 0.15, teamColor, w - scale, h * 0.25);
    px(g, scale * 0.7, h * 0.08, PAL.banner, w - scale * 1.4, 6);
    // door
    px(g, w / 2 - 4, h - 12, '#3a2a1a', 8, 12);
    // windows
    px(g, scale + 4, h * 0.5, '#1a2a3a', 4, 4);
    px(g, w - scale - 8, h * 0.5, '#1a2a3a', 4, 4);
  } else if (kind === 'house') {
    px(g, 2, h * 0.4, PAL.wood, w - 4, h * 0.6);
    px(g, 0, h * 0.25, teamColor, w, h * 0.25);
    // roof peak
    px(g, 2, h * 0.15, teamColor, w - 4, h * 0.15);
    px(g, w / 2 - 3, h - 10, '#3a2a1a', 6, 10);
    px(g, 4, h * 0.55, '#1a2a3a', 3, 3);
  } else if (kind === 'stockpile') {
    px(g, 1, h * 0.5, PAL.wood, w - 2, h * 0.5);
    px(g, 3, h * 0.35, PAL.woodHi, w - 6, 4);
    px(g, 4, h * 0.55, '#5a3a1a', 4, 4);
    px(g, w - 10, h * 0.6, PAL.stone, 5, 5);
  } else if (kind === 'granary') {
    px(g, 2, h * 0.3, PAL.wood, w - 4, h * 0.7);
    px(g, 0, h * 0.2, teamColor, w, h * 0.2);
    px(g, 4, h * 0.45, '#c2a050', 6, 6);
  } else if (kind === 'farm') {
    px(g, 0, h * 0.6, PAL.farm, w, h * 0.4);
    for (let i = 0; i < 4; i++) {
      px(g, 2 + i * 4, h * 0.45, '#d4c060', 2, h * 0.25);
    }
  } else if (kind === 'tower') {
    px(g, 3, h * 0.2, PAL.stone, w - 6, h * 0.8);
    px(g, 1, h * 0.1, teamColor, w - 2, h * 0.2);
    px(g, 5, h * 0.4, '#1a2a3a', 3, 3);
    px(g, w - 9, h * 0.4, '#1a2a3a', 3, 3);
  } else if (kind === 'wall' || kind === 'palisade') {
    const col = kind === 'wall' ? PAL.stone : PAL.wood;
    px(g, 1, 2, col, w - 2, h - 2);
    px(g, 0, 0, col, w, 3);
  } else if (kind === 'gate') {
    px(g, 0, 0, PAL.stone, w, h);
    px(g, w * 0.25, 2, '#3a2a1a', w * 0.5, h - 2);
    px(g, w * 0.45, h * 0.4, '#c0a040', 3, 3);
  } else if (kind === 'quarry') {
    px(g, 0, h * 0.4, PAL.rock, w, h * 0.6);
    px(g, 2, h * 0.25, PAL.rockHi, w - 4, h * 0.3);
  } else if (kind === 'ram') {
    px(g, 0, h * 0.3, PAL.wood, w, h * 0.5);
    px(g, w - 6, h * 0.2, '#4a4a52', 6, h * 0.6);
  } else if (kind === 'catapult') {
    px(g, 2, h * 0.5, PAL.wood, w - 4, h * 0.4);
    px(g, w * 0.3, h * 0.15, PAL.woodHi, 3, h * 0.5);
    px(g, w * 0.2, h * 0.1, '#5a5a62', 8, 4);
  } else if (kind === 'banner') {
    px(g, w / 2 - 1, 2, PAL.wood, 2, h - 2);
    px(g, w / 2 + 1, 2, teamColor, w / 2 - 1, h * 0.45);
  } else if (kind === 'grave' || kind === 'ruin') {
    px(g, 2, h * 0.3, PAL.stoneDark, w - 4, h * 0.7);
  } else {
    px(g, 1, 1, PAL.wood, w - 2, h - 2);
  }
  return c;
}

/** Free-pixel tree cluster */
export function makeTree(scale = 16): HTMLCanvasElement {
  const { c, g } = canvas(scale, scale + 4);
  px(g, scale * 0.4, scale * 0.55, PAL.wood, scale * 0.2, scale * 0.5);
  px(g, scale * 0.15, scale * 0.15, PAL.forest, scale * 0.7, scale * 0.55);
  px(g, scale * 0.25, scale * 0.05, PAL.forestHi, scale * 0.5, scale * 0.35);
  return c;
}

/** Cache of generated sprites */
const personCache = new Map<string, HTMLCanvasElement>();
const buildCache = new Map<string, HTMLCanvasElement>();
let wolfStrip: HTMLCanvasElement | null = null;
let treeImg: HTMLCanvasElement | null = null;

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

export function treeSprite(): HTMLCanvasElement {
  if (!treeImg) treeImg = makeTree(16);
  return treeImg;
}

export function clearSpriteCache() {
  personCache.clear();
  buildCache.clear();
  wolfStrip = null;
  treeImg = null;
}
