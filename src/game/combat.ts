/** Kingdom wars, rams, sieges, projectiles */

import { type World, type Kingdom } from './types';
import { findPath, moveAlong } from './path';
import { rng, roll, log, addBuilding } from './world';

export function thinkWar(w: World, k: Kingdom, dt: number): void {
  if (!w.laws.sieges) return;

  // hostility drift
  for (const other of w.kingdoms) {
    if (other.id === k.id) continue;
    if (k.hostility[other.id] === undefined) k.hostility[other.id] = 10;

    // personality modifiers
    let drift = 0;
    if (k.personality === 'raider') drift += 0.8;
    if (k.personality === 'proud') drift += 0.4;
    if (k.personality === 'turtle') drift -= 0.3;
    if (k.secure && k.food > 25 && k.pop >= 8) drift += 0.3;
    if (other.secure) drift -= 0.2;

    k.hostility[other.id] = Math.max(0, Math.min(100, (k.hostility[other.id] ?? 10) + drift * dt));
  }

  // declare war
  if (!k.warTarget && k.pop >= 7 && k.secure) {
    let best: Kingdom | null = null;
    let bestH = 55;
    for (const other of w.kingdoms) {
      if (other.id === k.id) continue;
      const h = k.hostility[other.id] ?? 0;
      if (h > bestH) {
        bestH = h;
        best = other;
      }
    }
    if (best && (k.personality === 'raider' || k.personality === 'proud' || bestH > 70)) {
      k.warTarget = best.id;
      log(w, `${k.name} marches on ${best.name}!`, k.id);
      // build a ram
      if (k.wood >= 10 && k.personality !== 'turtle') {
        k.wood -= 10;
        addBuilding(w, k.id, 'ram', k.keepX + 2, k.keepY + 3, 1, 1, false);
      }
    }
  }

  // prosecute war
  if (k.warTarget) {
    const target = w.kingdoms.find((kk) => kk.id === k.warTarget);
    if (!target || target.pop <= 0) {
      k.warTarget = undefined;
      k.intent = 'victorious';
      log(w, `${k.name} claims victory.`, k.id);
      return;
    }

    // send spears to attack
    const soldiers = w.people.filter((p) => p.kid === k.id && (p.role === 'spear' || p.role === 'villager') && p.hp > 0);
    const attackers = soldiers.slice(0, Math.min(5, soldiers.length));
    for (const s of attackers) {
      if (s.task?.kind === 'attack' || s.task?.kind === 'march') continue;
      s.role = 'spear';
      s.task = {
        kind: 'attack',
        tx: target.keepX,
        ty: target.keepY,
        targetId: target.id,
      };
      s.path = [];
    }

    // move finished rams toward enemy gate
    const rams = w.buildings.filter((b) => b.kid === k.id && b.kind === 'ram' && b.done);
    for (const ram of rams) {
      // find enemy gate
      const gate = w.buildings.find((b) => b.kid === target.id && b.kind === 'gate' && b.done);
      const tx = gate ? gate.x : target.keepX;
      const ty = gate ? gate.y : target.keepY;
      const dist = Math.hypot(ram.x - tx, ram.y - ty);
      if (dist > 1.2) {
        // crawl toward gate
        const dx = Math.sign(tx - ram.x);
        const dy = Math.sign(ty - ram.y);
        if (rng(w) < 0.4 * dt * 10) {
          const nx = ram.x + dx;
          const ny = ram.y + (dx === 0 ? dy : 0);
          if (nx >= 0 && ny >= 0) {
            ram.x = nx;
            ram.y = ny;
          }
        }
      } else {
        // batter
        if (gate) {
          gate.hp -= 8 * dt;
          if (gate.hp <= 0) {
            log(w, `${k.name}'s ram smashed the gate of ${target.name}!`, k.id);
            target.morale -= 15;
          }
        }
      }
    }

    // catapults
    const cats = w.buildings.filter((b) => b.kid === k.id && b.kind === 'catapult' && b.done);
    for (const cat of cats) {
      if (rng(w) < 0.03 * dt * 10) {
        const wall = w.buildings.find(
          (b) =>
            b.kid === target.id &&
            (b.kind === 'wall' || b.kind === 'palisade') &&
            b.done
        );
        if (wall) {
          w.projectiles.push({
            id: w.nextId++,
            x: cat.x + 0.5,
            y: cat.y + 0.5,
            tx: wall.x + 0.5,
            ty: wall.y + 0.5,
            speed: 5,
            dmg: 18,
            fromKid: k.id,
            kind: 'boulder',
          });
        }
      }
    }

    // peace chance if morale low or long war
    if (target.morale < 25 || (k.hostility[target.id] ?? 0) < 30) {
      if (rng(w) < 0.01 * dt * 10) {
        log(w, `${k.name} and ${target.name} call a truce.`, k.id);
        k.warTarget = undefined;
        k.hostility[target.id] = 20;
        target.hostility[k.id] = 20;
        // recall soldiers
        for (const p of w.people) {
          if (p.kid === k.id && p.task?.kind === 'attack') {
            p.task = null;
            p.path = [];
          }
        }
      }
    }
  }

  // build siege engines when at war
  if (k.warTarget && k.wood >= 14 && k.personality === 'raider' && rng(w) < 0.005 * dt * 10) {
    if (!w.buildings.some((b) => b.kid === k.id && b.kind === 'catapult')) {
      k.wood -= 14;
      addBuilding(w, k.id, 'catapult', k.keepX - 1, k.keepY + 2, 1, 1, false);
      log(w, `${k.name} builds a catapult.`, k.id);
    }
  }
}

export function updateCombat(w: World, dt: number): void {
  // projectiles
  for (const proj of w.projectiles) {
    const dx = proj.tx - proj.x;
    const dy = proj.ty - proj.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.3) {
      // impact
      if (proj.kind === 'arrow') {
        for (const wolf of w.wolves) {
          if (Math.hypot(wolf.x - proj.tx, wolf.y - proj.ty) < 0.8) {
            wolf.hp -= proj.dmg;
          }
        }
        for (const p of w.people) {
          if (p.kid !== proj.fromKid && Math.hypot(p.x - proj.tx, p.y - proj.ty) < 0.7) {
            p.hp -= proj.dmg;
          }
        }
      } else {
        // boulder
        for (const b of w.buildings) {
          if (Math.hypot(b.x + 0.5 - proj.tx, b.y + 0.5 - proj.ty) < 1.5) {
            b.hp -= proj.dmg;
            if (b.hp <= 0 && (b.kind === 'wall' || b.kind === 'palisade')) {
              log(w, 'A wall crumbles under stone.');
            }
          }
        }
      }
      proj.speed = -1; // mark dead
    } else {
      const step = proj.speed * dt;
      proj.x += (dx / dist) * step;
      proj.y += (dy / dist) * step;
    }
  }
  w.projectiles = w.projectiles.filter((p) => p.speed > 0);

  // sally: defenders with high morale may rush rams
  for (const k of w.kingdoms) {
    if (k.morale < 50) continue;
    const enemyRams = w.buildings.filter(
      (b) => b.kind === 'ram' && b.done && b.kid !== k.id && Math.hypot(b.x - k.keepX, b.y - k.keepY) < 14
    );
    if (!enemyRams.length) continue;
    if (rng(w) > 0.008 * dt * 10) continue;
    const spears = w.people.filter((p) => p.kid === k.id && p.role === 'spear' && p.hp > 0);
    const sally = spears.slice(0, 2);
    for (const s of sally) {
      const ram = enemyRams[0];
      s.task = { kind: 'sally', tx: ram.x, ty: ram.y, targetId: ram.id };
      s.path = [];
    }
    if (sally.length) log(w, `${k.name} sallies forth!`, k.id);
  }

  // process sally damage
  for (const p of w.people) {
    if (p.task?.kind !== 'sally') continue;
    const ram = w.buildings.find((b) => b.id === p.task!.targetId);
    if (!ram || ram.hp <= 0) {
      p.task = null;
      continue;
    }
    if (Math.hypot(p.x - ram.x, p.y - ram.y) < 1.2) {
      ram.hp -= 5 * dt;
      if (ram.hp <= 0) {
        log(w, `${p.name} burned a siege ram.`);
        p.task = null;
      }
    } else {
      if (!p.path.length) p.path = findPath(w, p.x | 0, p.y | 0, ram.x, ram.y, false, p.id);
      moveAlong(p, 1.8, dt);
    }
  }

  // breach repair: masons fix nearby damaged walls
  for (const p of w.people) {
    if (p.role !== 'mason' || p.task) continue;
    const damaged = w.buildings.find(
      (b) =>
        b.kid === p.kid &&
        (b.kind === 'wall' || b.kind === 'palisade' || b.kind === 'gate') &&
        b.done &&
        b.hp < b.maxHp * 0.7 &&
        Math.hypot(b.x - p.x, b.y - p.y) < 10
    );
    if (damaged) {
      p.task = { kind: 'repair', tx: damaged.x, ty: damaged.y, targetId: damaged.id };
    }
  }

  for (const p of w.people) {
    if (p.task?.kind !== 'repair') continue;
    const b = w.buildings.find((bb) => bb.id === p.task!.targetId);
    if (!b) {
      p.task = null;
      continue;
    }
    if (Math.hypot(p.x - b.x, p.y - b.y) < 1) {
      b.hp = Math.min(b.maxHp, b.hp + 6 * dt);
      if (b.hp >= b.maxHp * 0.95) p.task = null;
    } else {
      if (!p.path.length) p.path = findPath(w, p.x | 0, p.y | 0, b.x, b.y, false, p.id);
      moveAlong(p, 1.4, dt);
    }
  }
}

export function sparkWar(w: World, kidA: number, kidB: number): void {
  const a = w.kingdoms.find((k) => k.id === kidA);
  const b = w.kingdoms.find((k) => k.id === kidB);
  if (!a || !b) return;
  a.hostility[b.id] = 90;
  b.hostility[a.id] = 80;
  a.warTarget = b.id;
  log(w, `The gods stoke war between ${a.name} and ${b.name}.`);
}

export function forceTruce(w: World): void {
  for (const k of w.kingdoms) {
    if (k.warTarget) {
      const other = w.kingdoms.find((kk) => kk.id === k.warTarget);
      log(w, `A divine truce falls over ${k.name}${other ? ' and ' + other.name : ''}.`);
      k.warTarget = undefined;
      if (other) {
        k.hostility[other.id] = 15;
        other.hostility[k.id] = 15;
        other.warTarget = undefined;
      }
    }
    for (const p of w.people) {
      if (p.kid === k.id && (p.task?.kind === 'attack' || p.task?.kind === 'march')) {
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
  for (const p of w.people) {
    if (p.kid === kid) p.hp = Math.min(p.maxHp, p.hp + 3);
  }
  log(w, `${k.name} feels divine favor.`, kid);
}

export function fear(w: World, kid: number): void {
  const k = w.kingdoms.find((kk) => kk.id === kid);
  if (!k) return;
  k.morale = Math.max(5, k.morale - 30);
  log(w, `${k.name} is struck with dread.`, kid);
}
