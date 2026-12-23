// items.js — item boxes and the four pickups: boost canister, spin shell,
// banana slick and shield bubble. Comeback-weighted: leaders draw defence,
// trailers draw speed and shells.

import { itemBoxSpots } from './track.js';
import { startBoost, spinKart } from './karts.js';

export const ITEM_INFO = {
  boost:  { label: 'BOOST',  color: '#ff7a1a', blurb: 'speed burst' },
  shell:  { label: 'SHELL',  color: '#e63b2e', blurb: 'spins the kart ahead' },
  slick:  { label: 'SLICK',  color: '#9b59d0', blurb: 'dropped behind you' },
  shield: { label: 'SHIELD', color: '#2e9be6', blurb: 'blocks one hit' },
};

export function createItemBoxes() {
  return itemBoxSpots().map((s) => ({ ...s, active: true, respawn: 0, spin: Math.random() * 6 }));
}

function rollItem(position, total) {
  const r = Math.random();
  if (position <= 2) return r < 0.38 ? 'slick' : r < 0.68 ? 'shield' : r < 0.88 ? 'boost' : 'shell';
  if (position >= total - 1) return r < 0.45 ? 'boost' : r < 0.8 ? 'shell' : r < 0.93 ? 'shield' : 'slick';
  return r < 0.3 ? 'boost' : r < 0.58 ? 'shell' : r < 0.79 ? 'shield' : 'slick';
}

// Fire the held item. Returns a toast string for the HUD (player only).
export function useItem(kart, race) {
  if (!kart.item || kart.spinTimer > 0) return null;
  const item = kart.item;
  kart.item = null;
  if (item === 'boost') {
    startBoost(kart, 1.7);
    return 'BOOST!';
  }
  if (item === 'shield') {
    kart.shieldTimer = 9;
    return 'SHIELD UP!';
  }
  if (item === 'slick') {
    race.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 46,
      y: kart.y - Math.sin(kart.angle) * 46,
      owner: kart, age: 0, life: 22,
    });
    return 'SLICK DROPPED!';
  }
  // Shell: launches forward, homes gently on the nearest kart ahead.
  race.shells.push({
    x: kart.x + Math.cos(kart.angle) * 44,
    y: kart.y + Math.sin(kart.angle) * 44,
    angle: kart.angle, speed: 540, owner: kart, age: 0, life: 6,
  });
  return 'SHELL FIRED!';
}

function hitKart(target, race, dir) {
  if (target.shieldTimer > 0) {
    target.shieldTimer = 0;
    race.toasts.push({ text: target.isPlayer ? 'SHIELD BLOCKED IT!' : `${target.def.name}'S SHIELD BLOCKED IT`, t: 0 });
    race.burst(target.x, target.y, '#2e9be6', 16);
    return;
  }
  spinKart(target, dir);
  race.burst(target.x, target.y, '#ffffff', 14);
  if (target.isPlayer) race.toasts.push({ text: 'SPUN OUT!', t: 0 });
}

export function updateItems(race, dt) {
  // Item boxes: pickup + respawn.
  for (const box of race.boxes) {
    box.spin += dt * 2.4;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of race.karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 40 * 40) {
        kart.item = rollItem(kart.position, race.karts.length);
        kart.aiItemDelay = 0.8 + Math.random() * 1.6;
        box.active = false;
        box.respawn = 6;
        race.burst(box.x, box.y, '#ffcf3f', 12);
        if (kart.isPlayer) race.toasts.push({ text: `GOT ${ITEM_INFO[kart.item].label}!`, t: 0 });
        break;
      }
    }
  }

  // Shells in flight.
  for (const shell of race.shells) {
    shell.age += dt;
    let target = null, bestD2 = 460 * 460;
    for (const kart of race.karts) {
      if (kart === shell.owner || kart.finished) continue;
      const dx = kart.x - shell.x, dy = kart.y - shell.y, d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; target = kart; }
    }
    if (target && shell.age > 0.12) {
      const want = Math.atan2(target.y - shell.y, target.x - shell.x);
      let diff = want - shell.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      shell.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }
    shell.x += Math.cos(shell.angle) * shell.speed * dt;
    shell.y += Math.sin(shell.angle) * shell.speed * dt;
    if (shell.age > 0.25) {
      for (const kart of race.karts) {
        if (kart === shell.owner || kart.finished) continue;
        const dx = kart.x - shell.x, dy = kart.y - shell.y;
        if (dx * dx + dy * dy < 38 * 38) {
          hitKart(kart, race, 1);
          shell.life = 0;
          break;
        }
      }
    }
  }
  race.shells = race.shells.filter((s) => s.age < s.life);

  // Slicks on the road.
  for (const slick of race.slicks) {
    slick.age += dt;
    if (slick.age < 0.6) continue;
    for (const kart of race.karts) {
      if (kart.finished || kart.spinTimer > 0) continue;
      const dx = kart.x - slick.x, dy = kart.y - slick.y;
      if (dx * dx + dy * dy < 34 * 34) {
        hitKart(kart, race, -1);
        slick.life = 0;
        break;
      }
    }
  }
  race.slicks = race.slicks.filter((s) => s.age < s.life);
}
