/** Kingdom wars, diplomacy, sieges, conquest — Phase D */

import { type World, type Kingdom, type Building, relationOf, RACE_INFO } from './types';
import { findPath, moveAlong } from './path';
import { rng, roll, log, addBuilding } from './world';

function hostility(k: Kingdom, otherId: number): number {
  return k.hostility[otherId] ?? 15;
}

function setHostility(a: Kingdom, b: Kingdom, value: number): void {
  a.hostility[b.id] = Math.max(0, Math.min(100, value));
  b.hostility[a.id] = Math.max(0, Math.min(100, value));
}

function keepOf(w: World, k: Kingdom): Building | undefined {
  return w.buildings.find((b) => b.kid === k.id && b.kind === 'keep' && b.hp > 0);
}

function nearestGate(w: World, k: Kingdom): Building | null {
  const gates = w.buildings.filter(
    (b) => b.kid === k.id && b.done && (b.kind === 'gate' || b.kind === 'palisade' || b.kind === 'wall') && b.hp > 0
  );
  if (!gates.length) return null;
  gates.sort(
    (a, b) =>
      Math.hypot(a.x - k.keepX, a.y - k.keepY) - Math.hypot(b.x - k.keepX, b.y - k.keepY)
  );
  return gates[0];
}

export function thinkWar(w: World, k: Kingdom, dt: number): void {
  if (!w.laws.sieges) return;

  // --- Diplomacy: hostility drift ---
  for (const other of w.kingdoms) {
    if (other.id === k.id) continue;
    if (k.hostility[other.id] === undefined) k.hostility[other.id] = 12 + roll(w, 10);

    let drift = 0;
    if (k.personality === 'raider') drift += 0.9;
    if (k.personality === 'proud') drift += 0.45;
    if (k.personality === 'turtle') drift -= 0.35;
    if (k.personality === 'farmer') drift -= 0.15;

    // secure + fed kingdoms grow ambitious
    if (k.secure && k.food > 20 && k.pop >= 8) drift += 0.35;
    // weaker neighbors look like prey
    if (other.pop < k.pop - 3) drift += 0.25;
    // strong defended neighbors deter
    if (other.secure && (other.castleStage ?? 1) >= 2) drift -= 0.25;
    // shared border pressure (nearby keeps)
    const dist = Math.hypot(k.keepX - other.keepX, k.keepY - other.keepY);
    if (dist < 28) drift += 0.2;
    if (dist < 18) drift += 0.25;

    // orcs more aggressive; elves prefer rivals at range
    if (k.race === 'orc') drift += 0.2;
    if (k.race === 'elf' && dist > 30) drift -= 0.1;

    // at war: hostility stays high
    if (k.warTarget === other.id) drift = Math.max(drift, 0.5);

    k.hostility[other.id] = Math.max(0, Math.min(100, hostility(k, other.id) + drift * dt));
  }

  // --- Declare war ---
  if (!k.warTarget && k.pop >= 6 && (k.secure || k.personality === 'raider')) {
    let best: Kingdom | null = null;
    let bestScore = 0;
    for (const other of w.kingdoms) {
      if (other.id === k.id) continue;
      if (!keepOf(w, other)) continue;
      const h = hostility(k, other.id);
      if (h < 55) continue;
      // prefer weaker / closer
      const dist = Math.hypot(k.keepX - other.keepX, k.keepY - other.keepY);
      const score = h + (k.pop - other.pop) * 2 - dist * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = other;
      }
    }
    if (best && (k.personality === 'raider' || k.personality === 'proud' || bestScore > 65)) {
      k.warTarget = best.id;
      // Raiders prefer raid; proud/secure prefer conquer
      k.warGoal =
        k.personality === 'raider' || k.food < 12 || (k.castleStage ?? 1) < 2
          ? 'raid'
          : 'conquer';
      setHostility(k, best, Math.max(hostility(k, best.id), 85));
      log(
        w,
        `${k.name} declares ${k.warGoal === 'raid' ? 'a raid on' : 'war to conquer'} ${best.name}!`,
        k.id
      );
      if (k.wood >= 10 && k.personality !== 'turtle') {
        k.wood -= 10;
        addBuilding(w, k.id, 'ram', k.keepX + 2, k.keepY + 3, 1, 1, false);
      }
    }
  }

  // --- Prosecute war ---
  if (!k.warTarget) return;

  const target = w.kingdoms.find((kk) => kk.id === k.warTarget);
  if (!target || !keepOf(w, target)) {
    // target destroyed / no keep
    if (target) {
      log(w, `${k.name} triumphs over ${target.name}.`, k.id);
      k.hostility[target.id] = 25;
    }
    k.warTarget = undefined;
    k.warGoal = undefined;
    k.intent = 'victorious';
    return;
  }

  const goal = k.warGoal ?? 'raid';
  const tKeep = keepOf(w, target)!;

  // Recruit / send soldiers toward keep or granary
  const soldiers = w.people.filter(
    (p) => p.kid === k.id && (p.role === 'spear' || p.role === 'archer' || p.role === 'villager') && p.hp > 0
  );
  const maxSend = goal === 'conquer' ? 7 : 4;
  const attackers = soldiers.slice(0, Math.min(maxSend, soldiers.length));
  for (const s of attackers) {
    if (s.task?.kind === 'attack' || s.task?.kind === 'march') continue;
    if (s.role === 'villager') s.role = 'spear';
    let tx = tKeep.x;
    let ty = tKeep.y;
    if (goal === 'raid') {
      const gran = w.buildings.find((b) => b.kid === target.id && b.kind === 'granary' && b.done);
      const stock = w.buildings.find((b) => b.kid === target.id && b.kind === 'stockpile' && b.done);
      const loot = gran || stock;
      if (loot) {
        tx = loot.x;
        ty = loot.y;
      }
    }
    s.task = { kind: 'attack', tx, ty, targetId: target.id };
    s.path = [];
  }

  // Rams advance on gates
  const gate = nearestGate(w, target);
  const rams = w.buildings.filter((b) => b.kid === k.id && b.kind === 'ram' && b.done && b.hp > 0);
  for (const ram of rams) {
    const tx = gate ? gate.x : tKeep.x;
    const ty = gate ? gate.y : tKeep.y;
    const dist = Math.hypot(ram.x - tx, ram.y - ty);
    if (dist > 1.2) {
      const dx = Math.sign(tx - ram.x);
      const dy = Math.sign(ty - ram.y);
      if (rng(w) < 0.35 * dt * 10) {
        const nx = ram.x + dx;
        const ny = ram.y + (dx === 0 ? dy : 0);
        if (nx >= 0 && ny >= 0) {
          ram.x = nx;
          ram.y = ny;
        }
      }
    } else {
      // smash
      const hit = gate ?? tKeep;
      hit.hp -= 18 * dt;
      if (hit.hp <= 0) {
        hit.hp = 0;
        log(w, `${k.name}'s ram breaches ${target.name}'s ${hit.kind}!`, k.id);
        target.morale = Math.max(5, target.morale - 12);
      }
    }
  }

  // Catapults fire at walls / keep
  const cats = w.buildings.filter((b) => b.kid === k.id && b.kind === 'catapult' && b.done);
  for (const cat of cats) {
    if (rng(w) > 0.04 * dt * 10) continue;
    const walls = w.buildings.filter(
      (b) =>
        b.kid === target.id &&
        b.done &&
        b.hp > 0 &&
        (b.kind === 'wall' || b.kind === 'tower' || b.kind === 'keep' || b.kind === 'gate')
    );
    if (!walls.length) continue;
    const aim = walls[roll(w, walls.length)];
    w.projectiles.push({
      id: w.nextId++,
      x: cat.x + 0.5,
      y: cat.y + 0.5,
      tx: aim.x + 0.5,
      ty: aim.y + 0.5,
      speed: 4.5,
      dmg: 14,
      fromKid: k.id,
      kind: 'boulder',
    });
  }

  // Tower archers defend
  const towers = w.buildings.filter((b) => b.kid === target.id && b.kind === 'tower' && b.done && b.hp > 0);
  for (const tw of towers) {
    if (rng(w) > 0.06 * dt * 10) continue;
    const foes = w.people.filter(
      (p) => p.kid === k.id && p.hp > 0 && Math.hypot(p.x - tw.x, p.y - tw.y) < 12
    );
    if (!foes.length) continue;
    const foe = foes[roll(w, foes.length)];
    const raceMul = RACE_INFO[target.race ?? 'human']?.archer ?? 1;
    w.projectiles.push({
      id: w.nextId++,
      x: tw.x + 0.5,
      y: tw.y + 0.5,
      tx: foe.x,
      ty: foe.y,
      speed: 7,
      dmg: 4 * raceMul,
      fromKid: target.id,
      kind: 'arrow',
    });
  }

  // Melee: attackers near keep/loot deal damage; raid steals
  for (const p of w.people) {
    if (p.kid !== k.id || p.task?.kind !== 'attack' || p.hp <= 0) continue;
    if (Math.hypot(p.x - tKeep.x, p.y - tKeep.y) < 2.2) {
      const melee = RACE_INFO[k.race ?? 'human']?.melee ?? 1;
      tKeep.hp -= 3.5 * dt * melee;
      target.morale = Math.max(0, target.morale - 2 * dt);
      if (goal === 'raid' && rng(w) < 0.08 * dt * 10) {
        const stolenFood = Math.min(4, target.food);
        const stolenWood = Math.min(3, target.wood);
        target.food -= stolenFood;
        target.wood -= stolenWood;
        k.food += stolenFood;
        k.wood += stolenWood;
        if (stolenFood + stolenWood > 0 && rng(w) < 0.3) {
          log(w, `${k.name} raids supplies from ${target.name}.`, k.id);
        }
      }
    }
  }

  // --- Raid success: steal enough then withdraw ---
  if (goal === 'raid') {
    if (k.food > 40 || target.morale < 30 || hostility(k, target.id) < 40) {
      if (k.food > 35 || target.food < 8) {
        log(w, `${k.name} withdraws from raiding ${target.name}.`, k.id);
        k.warTarget = undefined;
        k.warGoal = undefined;
        setHostility(k, target, 40);
        // send attackers home
        for (const p of w.people) {
          if (p.kid === k.id && p.task?.kind === 'attack') {
            p.task = null;
            p.path = [];
          }
        }
      }
    }
  }

  // --- Conquer: keep destroyed → transfer ownership ---
  if (tKeep.hp <= 0) {
    conquerKeep(w, k, target, tKeep);
    return;
  }

  // Peace from low hostility / morale
  if (target.morale < 20 && hostility(k, target.id) < 50) {
    log(w, `${target.name} sues for peace with ${k.name}.`, target.id);
    k.warTarget = undefined;
    k.warGoal = undefined;
    setHostility(k, target, 22);
  }

  // Build siege engines
  if (k.wood >= 14 && (k.personality === 'raider' || goal === 'conquer') && rng(w) < 0.006 * dt * 10) {
    if (!w.buildings.some((b) => b.kid === k.id && b.kind === 'catapult')) {
      k.wood -= 14;
      addBuilding(w, k.id, 'catapult', k.keepX - 1, k.keepY + 2, 1, 1, false);
      log(w, `${k.name} builds a catapult.`, k.id);
    }
  }
}

function conquerKeep(w: World, winner: Kingdom, loser: Kingdom, keep: Building): void {
  log(w, `${winner.name} captures the keep of ${loser.name}!`, winner.id);

  // Transfer keep + nearby buildings
  keep.kid = winner.id;
  keep.hp = Math.max(20, keep.maxHp * 0.4);
  keep.done = true;
  for (const b of w.buildings) {
    if (b.kid !== loser.id) continue;
    if (b.kind === 'keep') continue;
    const d = Math.hypot(b.x - keep.x, b.y - keep.y);
    if (d < 10 || b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower' || b.kind === 'palisade') {
      b.kid = winner.id;
    }
  }

  // Some population defects
  let converted = 0;
  for (const p of w.people) {
    if (p.kid !== loser.id || p.hp <= 0) continue;
    if (Math.hypot(p.x - keep.x, p.y - keep.y) < 8 && rng(w) < 0.55) {
      p.kid = winner.id;
      p.color = winner.color;
      p.task = null;
      p.path = [];
      converted++;
    }
  }

  winner.wood += Math.floor(loser.wood * 0.35);
  winner.stone += Math.floor(loser.stone * 0.35);
  winner.food += Math.floor(loser.food * 0.4);
  winner.gold = (winner.gold ?? 0) + Math.floor((loser.gold ?? 0) * 0.4);
  loser.wood = Math.floor(loser.wood * 0.4);
  loser.stone = Math.floor(loser.stone * 0.4);
  loser.food = Math.floor(loser.food * 0.35);

  // Loser relocates or falls
  const otherKeep = w.buildings.find((b) => b.kid === loser.id && b.kind === 'keep' && b.hp > 0 && b.id !== keep.id);
  if (!otherKeep) {
    // Try to designate another building as refuge keep
    const refuge = w.buildings.find(
      (b) => b.kid === loser.id && b.done && (b.kind === 'stockpile' || b.kind === 'tower') && b.hp > 0
    );
    if (refuge && loser.pop > 3) {
      refuge.kind = 'keep';
      loser.keepX = refuge.x;
      loser.keepY = refuge.y;
      loser.morale = 30;
      loser.popularity = Math.min(loser.popularity ?? 40, 35);
      log(w, `${loser.name} regroups at a refuge.`, loser.id);
    } else {
      fallKingdom(w, loser, winner);
    }
  } else {
    loser.keepX = otherKeep.x;
    loser.keepY = otherKeep.y;
    loser.morale = 35;
  }

  winner.warTarget = undefined;
  winner.warGoal = undefined;
  winner.morale = Math.min(100, winner.morale + 15);
  setHostility(winner, loser, 55);
  if (converted) log(w, `${converted} folk swear to ${winner.name}.`, winner.id);
}

function fallKingdom(w: World, loser: Kingdom, winner?: Kingdom): void {
  log(w, `${loser.name} falls${winner ? ' to ' + winner.name : ''}.`, loser.id);
  for (const p of w.people) {
    if (p.kid === loser.id) {
      if (winner && rng(w) < 0.4) {
        p.kid = winner.id;
        p.color = winner.color;
      } else {
        p.hp = 0;
      }
      p.task = null;
      p.path = [];
    }
  }
  for (const b of w.buildings) {
    if (b.kid === loser.id) {
      if (winner && (b.kind === 'wall' || b.kind === 'farm' || b.kind === 'stockpile')) {
        b.kid = winner.id;
      } else if (b.kind === 'keep') {
        b.kind = 'ruin';
        b.hp = 0;
      }
    }
  }
  for (const k of w.kingdoms) {
    if (k.warTarget === loser.id) {
      k.warTarget = undefined;
      k.warGoal = undefined;
    }
    delete k.hostility[loser.id];
  }
  w.kingdoms = w.kingdoms.filter((k) => k.id !== loser.id);
}

export function updateCombat(w: World, dt: number): void {
  // Projectiles
  for (const proj of w.projectiles) {
    const dx = proj.tx - proj.x;
    const dy = proj.ty - proj.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.3) {
      if (proj.kind === 'arrow') {
        for (const wolf of w.wolves) {
          if (Math.hypot(wolf.x - proj.tx, wolf.y - proj.ty) < 0.8) wolf.hp -= proj.dmg;
        }
        for (const p of w.people) {
          if (p.kid !== proj.fromKid && Math.hypot(p.x - proj.tx, p.y - proj.ty) < 0.7) {
            p.hp -= proj.dmg;
          }
        }
      } else {
        for (const b of w.buildings) {
          if (Math.hypot(b.x + 0.5 - proj.tx, b.y + 0.5 - proj.ty) < 1.5) {
            b.hp -= proj.dmg;
            if (b.hp <= 0 && (b.kind === 'wall' || b.kind === 'palisade' || b.kind === 'gate')) {
              b.hp = 0;
              log(w, `A ${b.kind} crumbles under stone.`);
            }
          }
        }
      }
      proj.speed = -1;
    } else {
      const step = proj.speed * dt;
      proj.x += (dx / dist) * step;
      proj.y += (dy / dist) * step;
    }
  }
  w.projectiles = w.projectiles.filter((p) => p.speed > 0);

  // Destroy zero-HP walls (open breach)
  for (const b of w.buildings) {
    if (b.hp <= 0 && (b.kind === 'wall' || b.kind === 'palisade' || b.kind === 'gate')) {
      b.done = false;
      b.progress = 0;
    }
  }

  // Sally: defenders rush rams
  for (const k of w.kingdoms) {
    if (k.morale < 45) continue;
    const enemyRams = w.buildings.filter(
      (b) => b.kind === 'ram' && b.done && b.kid !== k.id && b.hp > 0 && Math.hypot(b.x - k.keepX, b.y - k.keepY) < 14
    );
    if (!enemyRams.length || rng(w) > 0.008 * dt * 10) continue;
    const spears = w.people.filter((p) => p.kid === k.id && (p.role === 'spear' || p.role === 'archer') && p.hp > 0);
    const sally = spears.slice(0, 2);
    for (const s of sally) {
      const ram = enemyRams[0];
      s.task = { kind: 'sally', tx: ram.x, ty: ram.y, targetId: ram.id };
      s.path = [];
    }
    if (sally.length) log(w, `${k.name} sallies forth!`, k.id);
  }

  for (const p of w.people) {
    if (p.task?.kind !== 'sally') continue;
    const ram = w.buildings.find((b) => b.id === p.task!.targetId);
    if (!ram || ram.hp <= 0) {
      p.task = null;
      continue;
    }
    if (Math.hypot(p.x - ram.x, p.y - ram.y) < 1.2) {
      ram.hp -= 12 * dt;
      if (ram.hp <= 0) {
        ram.hp = 0;
        log(w, 'A siege ram is destroyed!');
        p.task = null;
      }
    } else {
      if (!p.path.length) p.path = findPath(w, p.x | 0, p.y | 0, ram.x, ram.y, false, p.id);
      moveAlong(p, 1.6, dt);
    }
  }

  // Repair damaged fortifications
  for (const k of w.kingdoms) {
    if (k.warTarget) continue; // attackers don't repair at home as much
    const masons = w.people.filter((p) => p.kid === k.id && (p.role === 'mason' || p.role === 'villager') && p.hp > 0);
    for (const p of masons.slice(0, 3)) {
      if (p.task && p.task.kind !== 'idle' && p.task.kind !== 'repair') continue;
      const damaged = w.buildings.find(
        (b) =>
          b.kid === k.id &&
          b.done &&
          b.hp < b.maxHp * 0.85 &&
          (b.kind === 'wall' || b.kind === 'palisade' || b.kind === 'gate' || b.kind === 'tower') &&
          Math.hypot(b.x - p.x, b.y - p.y) < 12
      );
      if (damaged) {
        p.task = { kind: 'repair', tx: damaged.x, ty: damaged.y, targetId: damaged.id };
      }
    }
  }

  for (const p of w.people) {
    if (p.task?.kind !== 'repair') continue;
    const b = w.buildings.find((bb) => bb.id === p.task!.targetId);
    if (!b) {
      p.task = null;
      continue;
    }
    if (Math.hypot(p.x - b.x, p.y - b.y) < 1.2) {
      const wallMul = RACE_INFO[w.kingdoms.find((k) => k.id === p.kid)?.race ?? 'human']?.wall ?? 1;
      b.hp = Math.min(b.maxHp, b.hp + 7 * dt * wallMul);
      if (b.hp <= 0) {
        // rebuild breach
        b.hp = Math.min(b.maxHp, b.hp + 10 * dt);
        b.done = true;
        b.progress = 1;
      }
      if (b.hp >= b.maxHp * 0.95) p.task = null;
    } else {
      if (!p.path.length) p.path = findPath(w, p.x | 0, p.y | 0, b.x, b.y, false, p.id);
      moveAlong(p, 1.4, dt);
    }
  }

  // Kingdoms with no keep and tiny pop fall
  for (const k of [...w.kingdoms]) {
    if (!keepOf(w, k) && k.pop <= 2) {
      fallKingdom(w, k);
    }
  }
}

export function sparkWar(w: World, kidA: number, kidB: number): void {
  const a = w.kingdoms.find((k) => k.id === kidA);
  const b = w.kingdoms.find((k) => k.id === kidB);
  if (!a || !b) return;
  setHostility(a, b, 92);
  a.warTarget = b.id;
  a.warGoal = a.personality === 'raider' ? 'raid' : 'conquer';
  b.warTarget = a.id;
  b.warGoal = 'conquer';
  log(w, `The gods stoke war between ${a.name} and ${b.name}.`);
}

export function forceTruce(w: World): void {
  for (const k of w.kingdoms) {
    if (k.warTarget) {
      const other = w.kingdoms.find((kk) => kk.id === k.warTarget);
      log(w, `A divine truce falls over ${k.name}${other ? ' and ' + other.name : ''}.`);
      k.warTarget = undefined;
      k.warGoal = undefined;
      if (other) {
        setHostility(k, other, 18);
        other.warTarget = undefined;
        other.warGoal = undefined;
      }
    }
    for (const p of w.people) {
      if (p.kid === k.id && (p.task?.kind === 'attack' || p.task?.kind === 'march' || p.task?.kind === 'sally')) {
        p.task = null;
        p.path = [];
      }
    }
  }
}

export function inspire(w: World, kid: number): void {
  const k = w.kingdoms.find((kk) => kk.id === kid);
  if (!k) return;
  k.morale = Math.min(100, k.morale + 25);
  k.popularity = Math.min(100, (k.popularity ?? 50) + 8);
  for (const p of w.people) {
    if (p.kid === kid) p.hp = Math.min(p.maxHp, p.hp + 3);
  }
  log(w, `${k.name} feels divine favor.`, kid);
}

export function fear(w: World, kid: number): void {
  const k = w.kingdoms.find((kk) => kk.id === kid);
  if (!k) return;
  k.morale = Math.max(5, k.morale - 30);
  k.popularity = Math.max(0, (k.popularity ?? 50) - 10);
  log(w, `${k.name} is struck with dread.`, kid);
}

/** Relation label for UI */
export function relationLabel(w: World, a: Kingdom, b: Kingdom): string {
  const atWar = a.warTarget === b.id || b.warTarget === a.id;
  return relationOf(hostility(a, b.id), atWar);
}
