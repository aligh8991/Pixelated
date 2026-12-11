/** Simulation tick: roles, tasks, economy, births, seasons */

import {
  MAP_W,
  YEAR,
  T,
  inMap,
  idx,
  RACE_INFO,
  type World,
  type Person,
  type Kingdom,
  type Building,
  type Role,
} from './types';
import { findPath, moveAlong, tileBlocked } from './path';
import {
  rng,
  roll,
  log,
  nearestTerrain,
  spawnPerson,
  spawnWolf,
  addBuilding,
} from './world';
import { updateCombat, thinkWar } from './combat';

export function tick(w: World, dt: number): void {
  if (w.paused) return;
  w.tick++;
  if (w.tick % YEAR === 0) {
    w.year++;
    advanceSeason(w);
  }

  // decay shake/flash
  if (w.shake > 0) w.shake = Math.max(0, w.shake - dt);
  if (w.flash > 0) w.flash = Math.max(0, w.flash - dt);

  // wolves spawn
  if (w.laws.beasts && w.wolves.length < 6 && rng(w) < 0.008 * dt * 10) {
    spawnWolf(w);
  }

  for (const k of w.kingdoms) {
    thinkKingdom(w, k, dt);
    thinkWar(w, k, dt);
  }

  assignRoles(w);

  for (const p of w.people) {
    if (p.hp <= 0) continue;
    updatePerson(w, p, dt);
  }

  for (const wolf of w.wolves) {
    updateWolf(w, wolf, dt);
  }

  updateCombat(w, dt);

  // cleanup dead
  w.people = w.people.filter((p) => p.hp > 0);
  w.wolves = w.wolves.filter((ww) => ww.hp > 0);
  w.buildings = w.buildings.filter((b) => b.hp > 0);

  // update pop counts
  for (const k of w.kingdoms) {
    k.pop = w.people.filter((p) => p.kid === k.id).length;
  }

  // remove empty kingdoms → ruins
  for (const k of w.kingdoms) {
    if (k.pop === 0 && !w.buildings.some((b) => b.kid === k.id && b.kind === 'keep' && b.hp > 0)) {
      log(w, `${k.name} falls silent. Only ruins remain.`, k.id);
      for (const b of w.buildings) {
        if (b.kid === k.id && b.kind === 'keep') {
          b.kind = 'ruin';
          b.kid = -1;
        }
      }
    }
  }
  w.kingdoms = w.kingdoms.filter((k) => k.pop > 0 || w.buildings.some((b) => b.kid === k.id && b.kind === 'keep'));
}

function advanceSeason(w: World): void {
  if (!w.laws.seasons) return;
  const order = ['spring', 'summer', 'autumn', 'winter'] as const;
  const i = order.indexOf(w.season);
  w.season = order[(i + 1) % 4];
  if (w.season === 'winter') {
    log(w, 'Winter grips the island. Granaries will be tested.');
    for (const k of w.kingdoms) {
      k.food = Math.max(0, k.food - Math.max(2, (k.pop * 0.4) | 0));
    }
  } else if (w.season === 'spring') {
    log(w, `Year ${w.year}. Spring returns.`);
  }
}

function thinkKingdom(w: World, k: Kingdom, dt: number): void {
  const race = RACE_INFO[k.race ?? 'human'];
  // Ensure economy fields exist (old saves)
  if (k.popularity == null) k.popularity = 60;
  if (k.tax == null) k.tax = 1;
  if (k.rations == null) k.rations = 1;
  if (k.gold == null) k.gold = 10;
  if (k.castleStage == null) k.castleStage = 1;

  const farms = w.buildings.filter((b) => b.kid === k.id && b.kind === 'farm' && b.done);
  const hasGranary = w.buildings.some((b) => b.kid === k.id && b.kind === 'granary' && b.done);
  const seasonMul = w.season === 'winter' ? 0.3 : w.season === 'autumn' ? 1.15 : 1;

  // Food from farms (race farm trait)
  k.food += farms.length * 0.16 * dt * seasonMul * race.farm;

  // Ration consumption: half / normal / extra
  const rationMul = k.rations === 0 ? 0.55 : k.rations === 2 ? 1.35 : 1;
  if (w.laws.hunger) {
    k.food -= k.pop * 0.045 * dt * rationMul;
    if (k.food < 0) k.food = 0;
  }

  // Tax → gold (higher tax hurts popularity later)
  const taxRate = [0, 0.02, 0.05, 0.09][k.tax] ?? 0.05;
  k.gold += k.pop * taxRate * dt;

  // AI governor: adjust tax & rations from food / popularity
  if (rng(w) < 0.015 * dt * 10) {
    if (k.food < k.pop * 1.5 && k.rations > 0) k.rations--;
    else if (k.food > k.pop * 4 && k.rations < 2) k.rations++;
    if (k.popularity < 35 && k.tax > 0) k.tax--;
    else if (k.popularity > 75 && k.gold < 30 && k.tax < 3) k.tax++;
    else if (k.food < 8 && k.tax > 0) k.tax = Math.max(0, k.tax - 1);
  }

  // Popularity 0..100 (Stronghold-style drivers)
  let popDelta = 0;
  // Food security
  if (k.food > k.pop * 3) popDelta += 1.2;
  else if (k.food > k.pop) popDelta += 0.4;
  else if (k.food < 5) popDelta -= 2.5;
  else popDelta -= 1.0;
  // Rations
  if (k.rations === 2) popDelta += 0.8;
  if (k.rations === 0) popDelta -= 1.2;
  // Tax
  popDelta -= k.tax * 0.55;
  // Race: orcs need less popularity pressure
  popDelta *= 1 / Math.max(0.5, race.popNeed);
  // Safety
  if (k.secure) popDelta += 0.35;
  if (k.warTarget) popDelta -= 0.4;
  if (hasGranary) popDelta += 0.15;
  k.popularity = Math.max(0, Math.min(100, k.popularity + popDelta * dt * 0.8));
  k.morale = Math.max(10, Math.min(100, k.morale * 0.98 + k.popularity * 0.02));

  // Births / immigration from high popularity; emigration when low
  const popCap = 12 + (k.castleStage | 0) * 8 + (hasGranary ? 4 : 0);
  const birthChance = 0.01 * (k.popularity / 50) * dt * 10;
  if (k.popularity > 45 && k.pop < popCap && k.food > 14 && rng(w) < birthChance) {
    const keep = w.buildings.find((b) => b.kid === k.id && b.kind === 'keep');
    if (keep) {
      spawnPerson(w, k.id, keep.x + 1 + rng(w), keep.y + 2 + rng(w));
      k.food -= 5;
      k.births++;
      if (rng(w) < 0.35) log(w, `New folk join ${k.name}.`, k.id);
    }
  }
  // Low popularity: peasants leave
  if (k.popularity < 25 && k.pop > 4 && rng(w) < 0.02 * dt * 10) {
    const leave = w.people.find((p) => p.kid === k.id && p.role !== 'spear' && p.role !== 'archer');
    if (leave) {
      leave.hp = 0;
      k.deaths++;
      log(w, `Peasants abandon ${k.name}.`, k.id);
    }
  }

  // enqueue walls / upgrades
  enqueueWalls(w, k);
  enqueueUpgrades(w, k);
  updateCastleStage(w, k);

  // build farms if food low
  if (farms.length < 4 && k.wood >= 4 && rng(w) < 0.02 * dt * 10) {
    const site = findBuildSite(w, k, 8);
    if (site) {
      addBuilding(w, k.id, 'farm', site.x, site.y, 1, 1, false);
      k.wood -= 4;
      w.terrain[idx(site.x, site.y)] = T.FARM;
    }
  }

  // stockpile
  if (!w.buildings.some((b) => b.kid === k.id && b.kind === 'stockpile')) {
    const site = findBuildSite(w, k, 5);
    if (site && k.wood >= 3) {
      addBuilding(w, k.id, 'stockpile', site.x, site.y, 1, 1, false);
      k.wood -= 3;
    }
  }

  // granary
  if (!w.buildings.some((b) => b.kid === k.id && b.kind === 'granary') && k.wood >= 5) {
    const site = findBuildSite(w, k, 6);
    if (site) {
      addBuilding(w, k.id, 'granary', site.x, site.y, 1, 1, false);
      k.wood -= 5;
    }
  }

  // quarry (dwarves prefer)
  if (k.stone < 20 && !w.buildings.some((b) => b.kid === k.id && b.kind === 'quarry')) {
    const rock = nearestTerrain(w, k.keepX, k.keepY, T.ROCK, 18);
    if (rock && k.wood >= 6) {
      addBuilding(w, k.id, 'quarry', rock.x, rock.y, 1, 1, false);
      k.wood -= 6;
    }
  }

  // secure check
  k.secure = ringReady(w, k);

  // intent text
  if (k.warTarget) k.intent = 'at war';
  else if (k.popularity < 30) k.intent = 'unrest';
  else if (!k.secure) k.intent = 'fortifying';
  else if (k.food < 15) k.intent = 'hungry';
  else if (k.castleStage < 3) k.intent = 'expanding';
  else k.intent = k.personality === 'raider' ? 'restless' : 'prospering';
}

function updateCastleStage(w: World, k: Kingdom): void {
  const walls = w.buildings.filter(
    (b) =>
      b.kid === k.id &&
      b.done &&
      (b.kind === 'palisade' || b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower')
  ).length;
  const stoneWalls = w.buildings.filter((b) => b.kid === k.id && b.done && b.kind === 'wall').length;
  const towers = w.buildings.filter((b) => b.kid === k.id && b.done && b.kind === 'tower').length;
  let stage = 1;
  if (walls >= 8) stage = 2;
  if (stoneWalls >= 6 && towers >= 2) stage = 3;
  if (stage > k.castleStage) {
    k.castleStage = stage;
    log(w, `${k.name} reaches castle stage ${stage}.`, k.id);
  }
}

function findBuildSite(w: World, k: Kingdom, radius: number): { x: number; y: number } | null {
  for (let a = 0; a < 40; a++) {
    const x = k.keepX + roll(w, radius * 2) - radius;
    const y = k.keepY + roll(w, radius * 2) - radius;
    if (!inMap(x, y)) continue;
    const t = w.terrain[idx(x, y)];
    if (t === T.WATER || t === T.ROCK || t === T.FOREST) continue;
    if (w.buildings.some((b) => b.x === x && b.y === y)) continue;
    return { x, y };
  }
  return null;
}

function enqueueWalls(w: World, k: Kingdom): void {
  if (!k.wallPlan.length) return;
  const pending = w.buildings.filter(
    (b) => b.kid === k.id && !b.done && (b.kind === 'palisade' || b.kind === 'gate' || b.kind === 'tower')
  ).length;
  if (pending >= 3) return;

  const next = k.wallPlan[0];
  if (!next) return;
  if (w.buildings.some((b) => b.x === next.x && b.y === next.y && (b.kind === 'palisade' || b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower'))) {
    k.wallPlan.shift();
    return;
  }
  const cost = next.kind === 'tower' ? 6 : next.kind === 'gate' ? 5 : 3;
  if (k.wood < cost) return;
  k.wood -= cost;
  addBuilding(w, k.id, next.kind, next.x, next.y, 1, 1, false);
  k.wallPlan.shift();
}

function enqueueUpgrades(w: World, k: Kingdom): void {
  const race = RACE_INFO[k.race ?? 'human'];
  const stoneCost = Math.max(5, Math.round(8 / race.wall));
  if (k.stone < stoneCost) return;
  const palisades = w.buildings.filter((b) => b.kid === k.id && b.kind === 'palisade' && b.done && !b.upgrading);
  if (!palisades.length || !k.secure) return;
  if (rng(w) > 0.025 * race.wall) return;
  const b = palisades[roll(w, palisades.length)];
  b.upgrading = true;
  b.progress = 0;
  b.done = false;
  b.kind = 'wall';
  b.maxHp = Math.round(80 * race.wall);
  k.stone -= stoneCost;
}

function ringReady(w: World, k: Kingdom): boolean {
  const walls = w.buildings.filter(
    (b) =>
      b.kid === k.id &&
      b.done &&
      !b.upgrading &&
      (b.kind === 'palisade' || b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower')
  );
  return walls.length >= 12;
}

function assignRoles(w: World): void {
  for (const k of w.kingdoms) {
    const people = w.people.filter((p) => p.kid === k.id && p.hp > 0);
    const need: Role[] = [];

    const farms = w.buildings.filter((b) => b.kid === k.id && b.kind === 'farm').length;
    const builders = w.buildings.filter((b) => b.kid === k.id && !b.done).length;
    const towers = w.buildings.filter((b) => b.kid === k.id && b.kind === 'tower' && b.done);

    for (let i = 0; i < Math.min(farms, 4); i++) need.push('farmer');
    need.push('woodcutter', 'woodcutter');
    if (builders > 0 || k.wallPlan.length > 0) need.push('mason', 'mason');
    if (w.buildings.some((b) => b.kid === k.id && b.kind === 'quarry')) need.push('mason');
    // military — race biases (elves more archers, orcs more spears)
    const race = RACE_INFO[k.race ?? 'human'];
    const spears = Math.min(4, Math.max(1, ((people.length / 5) * race.melee) | 0));
    const archerNeed = Math.min(
      4,
      Math.max(towers.length, ((people.length / 7) * race.archer) | 0)
    );
    for (let i = 0; i < spears; i++) need.push('spear');
    for (let i = 0; i < archerNeed; i++) need.push('archer');

    // assign stable roles
    const used = new Set<number>();
    for (const role of need) {
      // keep existing
      let p = people.find((pp) => pp.role === role && !used.has(pp.id));
      if (!p) p = people.find((pp) => (pp.role === 'villager' || pp.role === role) && !used.has(pp.id));
      if (!p) continue;
      used.add(p.id);
      if (p.role !== role) {
        p.role = role;
        p.task = null;
        p.path = [];
      }
      if (role === 'archer') {
        const freeTower = towers.find((t) => !people.some((pp) => pp.towerId === t.id && pp.id !== p!.id));
        if (freeTower) p.towerId = freeTower.id;
      }
    }
    // rest villagers
    for (const p of people) {
      if (!used.has(p.id) && p.role !== 'rammer') {
        if (p.role !== 'villager') {
          p.role = 'villager';
          p.task = null;
          p.towerId = undefined;
        }
      }
    }
  }
}

function updatePerson(w: World, p: Person, dt: number): void {
  // hunger
  if (w.laws.hunger) {
    p.hunger += dt * 0.3;
    if (p.hunger > 20) {
      const k = w.kingdoms.find((kk) => kk.id === p.kid);
      if (k && k.food > 0) {
        k.food -= 0.5;
        p.hunger = Math.max(0, p.hunger - 8);
      } else {
        p.hp -= dt * 0.8;
        if (p.hp <= 0) {
          killPerson(w, p, 'starved');
          return;
        }
      }
    }
  }

  if (w.laws.aging) {
    p.age += dt / YEAR;
    if (p.age > 70 && rng(w) < 0.001 * dt * 10) {
      killPerson(w, p, 'old age');
      return;
    }
  }

  // military auto-tasks
  if (p.role === 'spear' && !p.task) {
    // hunt nearby wolves
    const wolf = w.wolves.find((ww) => Math.hypot(ww.x - p.x, ww.y - p.y) < 12);
    if (wolf) {
      p.task = { kind: 'hunt', tx: wolf.x | 0, ty: wolf.y | 0, targetId: wolf.id };
    }
  }

  if (p.role === 'archer' && p.towerId) {
    const tower = w.buildings.find((b) => b.id === p.towerId);
    if (tower && (Math.abs(p.x - (tower.x + 0.5)) > 0.4 || Math.abs(p.y - (tower.y + 0.5)) > 0.4)) {
      if (!p.path.length) {
        p.path = findPath(w, p.x | 0, p.y | 0, tower.x, tower.y, false, p.id);
      }
      moveAlong(p, 1.6, dt);
      return;
    }
    // shoot wolves / enemies
    const target = w.wolves.find((ww) => Math.hypot(ww.x - p.x, ww.y - p.y) < 9);
    if (target && rng(w) < 0.08 * dt * 10) {
      w.projectiles.push({
        id: w.nextId++,
        x: p.x,
        y: p.y,
        tx: target.x,
        ty: target.y,
        speed: 8,
        dmg: 3,
        fromKid: p.kid,
        kind: 'arrow',
      });
    }
    return;
  }

  if (!p.task) {
    chooseTask(w, p);
  }

  if (!p.task) {
    // idle wander near keep
    if (!p.path.length && rng(w) < 0.02 * dt * 10) {
      const k = w.kingdoms.find((kk) => kk.id === p.kid);
      if (k) {
        const tx = k.keepX + roll(w, 8) - 3;
        const ty = k.keepY + roll(w, 8) - 3;
        if (inMap(tx, ty) && !tileBlocked(w, tx, ty, false, p.id)) {
          p.path = findPath(w, p.x | 0, p.y | 0, tx, ty, false, p.id);
        }
      }
    }
    moveAlong(p, 1.2, dt);
    return;
  }

  runTask(w, p, dt);
}

function chooseTask(w: World, p: Person): void {
  const k = w.kingdoms.find((kk) => kk.id === p.kid);
  if (!k) return;

  if (p.role === 'farmer') {
    const farm = w.buildings.find((b) => b.kid === k.id && b.kind === 'farm' && (!b.done || true));
    if (farm) {
      p.task = { kind: farm.done ? 'farm' : 'build', tx: farm.x, ty: farm.y, targetId: farm.id };
      return;
    }
  }

  if (p.role === 'woodcutter') {
    const tree = nearestTerrain(w, p.x, p.y, T.FOREST, 16);
    if (tree) {
      p.task = { kind: 'chop', tx: tree.x, ty: tree.y };
      return;
    }
  }

  if (p.role === 'mason') {
    // unfinished buildings
    const site = w.buildings.find(
      (b) => b.kid === k.id && !b.done && (!b.workerId || !w.people.some((pp) => pp.id === b.workerId && pp.hp > 0))
    );
    if (site) {
      site.workerId = p.id;
      p.task = { kind: 'build', tx: site.x, ty: site.y, targetId: site.id };
      return;
    }
    // quarry
    const q = w.buildings.find((b) => b.kid === k.id && b.kind === 'quarry' && b.done);
    if (q) {
      p.task = { kind: 'quarry', tx: q.x, ty: q.y, targetId: q.id };
      return;
    }
  }

  if (p.role === 'spear') {
    const wolf = w.wolves.find((ww) => Math.hypot(ww.x - p.x, ww.y - p.y) < 14);
    if (wolf) {
      p.task = { kind: 'hunt', tx: wolf.x | 0, ty: wolf.y | 0, targetId: wolf.id };
    }
  }
}

function runTask(w: World, p: Person, dt: number): void {
  const task = p.task!;
  const tx = task.tx;
  const ty = task.ty;
  const dist = Math.hypot(p.x - (tx + 0.5), p.y - (ty + 0.5));

  if (dist > 0.7) {
    if (!p.path.length || p.stuck > 1) {
      p.path = findPath(w, p.x | 0, p.y | 0, tx, ty, false, p.id);
      p.stuck = 0;
    }
    moveAlong(p, p.role === 'spear' ? 1.7 : 1.4, dt);
    return;
  }

  // arrived — do work
  if (task.kind === 'chop') {
    if (p.work <= 0) p.work = 1.2;
    p.work -= dt;
    if (p.work <= 0) {
      const i = idx(tx, ty);
      if (w.woodLeft[i] > 0) {
        w.woodLeft[i]--;
        p.carrying = { wood: 2 };
        if (w.woodLeft[i] <= 0) w.terrain[i] = T.GRASS;
      }
      p.work = 0;
      // haul back
      const k = w.kingdoms.find((kk) => kk.id === p.kid);
      const stock = w.buildings.find((b) => b.kid === p.kid && b.kind === 'stockpile') ||
        w.buildings.find((b) => b.kid === p.kid && b.kind === 'keep');
      if (stock && p.carrying) {
        p.task = { kind: 'haul', tx: stock.x, ty: stock.y, targetId: stock.id };
      } else {
        p.task = null;
      }
    }
    return;
  }

  if (task.kind === 'haul') {
    const k = w.kingdoms.find((kk) => kk.id === p.kid);
    if (k && p.carrying) {
      if (p.carrying.wood) k.wood += p.carrying.wood;
      if (p.carrying.stone) k.stone += p.carrying.stone;
      if (p.carrying.food) k.food += p.carrying.food;
      p.carrying = null;
    }
    p.task = null;
    return;
  }

  if (task.kind === 'build') {
    const b = w.buildings.find((bb) => bb.id === task.targetId);
    if (!b || b.done) {
      p.task = null;
      return;
    }
    b.progress += dt * 0.25;
    if (b.progress >= 1) {
      b.progress = 1;
      b.done = true;
      b.upgrading = false;
      b.hp = b.maxHp;
      b.workerId = undefined;
      p.task = null;
    }
    return;
  }

  if (task.kind === 'farm') {
    const k = w.kingdoms.find((kk) => kk.id === p.kid);
    if (k) k.food += dt * 0.4;
    // stay a bit then idle
    if (rng(w) < 0.02 * dt * 10) p.task = null;
    return;
  }

  if (task.kind === 'quarry') {
    if (p.work <= 0) p.work = 1.5;
    p.work -= dt;
    if (p.work <= 0) {
      p.carrying = { stone: 2 };
      p.work = 0;
      const stock = w.buildings.find((b) => b.kid === p.kid && b.kind === 'stockpile') ||
        w.buildings.find((b) => b.kid === p.kid && b.kind === 'keep');
      if (stock) p.task = { kind: 'haul', tx: stock.x, ty: stock.y };
      else p.task = null;
    }
    return;
  }

  if (task.kind === 'hunt') {
    const wolf = w.wolves.find((ww) => ww.id === task.targetId);
    if (!wolf || wolf.hp <= 0) {
      p.task = null;
      return;
    }
    task.tx = wolf.x | 0;
    task.ty = wolf.y | 0;
    if (Math.hypot(p.x - wolf.x, p.y - wolf.y) < 0.9) {
      wolf.hp -= dt * 4;
      p.hp -= dt * 1.5;
      if (wolf.hp <= 0) {
        log(w, `${p.name} slew a wolf.`);
        p.task = null;
      }
      if (p.hp <= 0) killPerson(w, p, 'a wolf');
    } else {
      p.path = findPath(w, p.x | 0, p.y | 0, wolf.x | 0, wolf.y | 0, false, p.id);
      moveAlong(p, 1.8, dt);
    }
    return;
  }

  if (task.kind === 'march' || task.kind === 'attack') {
    // handled more in combat — keep walking
    if (dist <= 0.7) {
      // arrived at target area
      if (task.kind === 'attack') {
        // strike nearby enemy building / person
        const enemyB = w.buildings.find(
          (b) => b.kid !== p.kid && b.kid >= 0 && Math.hypot(b.x - p.x, b.y - p.y) < 2
        );
        if (enemyB) {
          enemyB.hp -= dt * 3;
          if (enemyB.hp <= 0) log(w, `${p.name} toppled a ${enemyB.kind}.`);
        }
        const enemyP = w.people.find(
          (pp) => pp.kid !== p.kid && pp.hp > 0 && Math.hypot(pp.x - p.x, pp.y - p.y) < 1.2
        );
        if (enemyP) {
          enemyP.hp -= dt * 3;
          p.hp -= dt * 2;
        }
      }
    } else {
      if (!p.path.length) p.path = findPath(w, p.x | 0, p.y | 0, tx, ty, false, p.id);
      moveAlong(p, 1.6, dt);
    }
    return;
  }

  p.task = null;
}

function updateWolf(w: World, wolf: { id: number; x: number; y: number; hp: number; targetId?: number; path: { x: number; y: number }[]; lx: number; ly: number; stuck: number }, dt: number): void {
  // seek nearest person
  let best: Person | null = null;
  let bestD = 18;
  for (const p of w.people) {
    if (p.hp <= 0) continue;
    const d = Math.hypot(p.x - wolf.x, p.y - wolf.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }

  if (best) {
    if (bestD < 0.85) {
      best.hp -= dt * 3;
      wolf.hp -= dt * 1.2;
      if (best.hp <= 0) killPerson(w, best, 'a wolf');
    } else {
      if (!wolf.path.length || wolf.stuck > 1) {
        wolf.path = findPath(w, wolf.x | 0, wolf.y | 0, best.x | 0, best.y | 0, true);
        wolf.stuck = 0;
      }
      moveAlong(wolf, 1.5, dt);
    }
  } else {
    // wander
    if (!wolf.path.length && rng(w) < 0.03 * dt * 10) {
      const tx = (wolf.x | 0) + roll(w, 10) - 5;
      const ty = (wolf.y | 0) + roll(w, 10) - 5;
      if (inMap(tx, ty)) wolf.path = findPath(w, wolf.x | 0, wolf.y | 0, tx, ty, true);
    }
    moveAlong(wolf, 1.1, dt);
  }
}

function killPerson(w: World, p: Person, cause: string): void {
  p.hp = 0;
  const k = w.kingdoms.find((kk) => kk.id === p.kid);
  if (k) {
    k.deaths++;
    k.morale = Math.max(5, k.morale - 4);
    // grave
    addBuilding(w, k.id, 'grave', p.x | 0, p.y | 0, 1, 1, true);
  }
  if (rng(w) < 0.4) log(w, `${p.name} died (${cause}).`, p.kid);
}
