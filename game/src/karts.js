// karts.js — kart definitions and arcade physics: throttle, grip,
// drifting with a chargeable mini-turbo, boosts and one clean spin per hit.

import { gridSlot, surfaceAt, CACTI, SAMPLE_COUNT } from './track.js';

export const KART_DEFS = [
  { name: 'YOU',   color: '#ffcf3f', dark: '#c98f00', helmet: '#e63b2e' },
  { name: 'RUBY',  color: '#e63b2e', dark: '#9c1f14', helmet: '#ffffff' },
  { name: 'AZURE', color: '#2e9be6', dark: '#1663a0', helmet: '#ffcf3f' },
  { name: 'JADE',  color: '#2fbf71', dark: '#187a45', helmet: '#123c69' },
  { name: 'VIOLET', color: '#9b59d0', dark: '#65359a', helmet: '#ffe9a8' },
  { name: 'EMBER', color: '#ff7a1a', dark: '#b34a00', helmet: '#263238' },
];

export function createKart(defIndex, slot, isPlayer) {
  const g = gridSlot(slot);
  return {
    def: KART_DEFS[defIndex], isPlayer,
    x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0,
    trackIdx: g.idx, progress: g.idx - SAMPLE_COUNT, // samples; start line = 0, one lap = SAMPLE_COUNT
    lap: 1, position: slot + 1, finished: false, finishTime: null,
    item: null, itemTimer: 0, shieldTimer: 0, boostTimer: 0,
    spinTimer: 0, spinDir: 1, drifting: false, driftCharge: 0, driftDir: 0,
    surface: 'asphalt', speedKmh: 0, skill: 0.95 + defIndex * 0.008,
    aiOffset: 0, aiItemDelay: 0, stuckTimer: 0,
  };
}

const SURFACE_LIMITS = { asphalt: 1, dirt: 0.62, sand: 0.42 };
export const BASE_TOP_SPEED = 302; // world units per second

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

export function startBoost(kart, seconds) {
  kart.boostTimer = Math.max(kart.boostTimer, seconds);
}

// A hit spins the kart exactly once: one full rotation, speed scrubbed,
// then control returns. A shield eats the hit instead (handled by caller).
export function spinKart(kart, dir = 1) {
  if (kart.spinTimer > 0) return;
  kart.spinTimer = 1.05;
  kart.spinDir = dir;
  kart.drifting = false;
  kart.driftCharge = 0;
}

// input: {throttle: -1..1, steer: -1..1, drift: bool}
// Returns events for effects/audio: {sparks, dust, miniTurbo, cactusHit}
export function updateKartPhysics(kart, input, dt) {
  const events = { sparks: 0, dust: false, miniTurbo: false, cactusHit: false };
  const ground = surfaceAt(kart.x, kart.y, kart.trackIdx);
  kart.surface = ground.surface;
  kart.trackIdx = ground.idx;

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fSpeed = kart.vx * fx + kart.vy * fy;
  let lSpeed = -kart.vx * fy + kart.vy * fx;

  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.angle += kart.spinDir * (Math.PI * 2 / 1.05) * dt;
    fSpeed *= Math.pow(0.12, dt);
    lSpeed *= Math.pow(0.12, dt);
    kart.vx = fx * fSpeed - fy * lSpeed;
    kart.vy = fy * fSpeed + fx * lSpeed;
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    kart.speedKmh = Math.round(Math.abs(fSpeed) * 0.45);
    return events;
  }

  const boosted = kart.boostTimer > 0;
  if (boosted) kart.boostTimer -= dt;
  const surfaceCap = SURFACE_LIMITS[kart.surface];
  const topSpeed = BASE_TOP_SPEED * (boosted ? 1.45 : surfaceCap) * (kart.isPlayer ? 1 : kart.skill);

  // Throttle / brake / reverse.
  if (input.throttle > 0) {
    const accel = boosted ? 430 : 300;
    if (fSpeed < topSpeed) fSpeed = Math.min(topSpeed, fSpeed + accel * input.throttle * dt);
  } else if (input.throttle < 0) {
    fSpeed = Math.max(-130, fSpeed + 420 * input.throttle * dt);
  }
  // Rolling drag and off-road scrub pull speed toward the surface cap.
  const drag = kart.surface === 'asphalt' ? 26 : 150;
  if (fSpeed > topSpeed) fSpeed = Math.max(topSpeed, fSpeed - 320 * dt);
  else if (input.throttle === 0) fSpeed -= Math.sign(fSpeed) * Math.min(Math.abs(fSpeed), drag * dt);

  // Steering: stronger at speed, sharper again while drifting.
  const speedFactor = Math.min(1, Math.abs(fSpeed) / 140);
  const wantDrift = input.drift && Math.abs(input.steer) > 0.15 && fSpeed > 150 && kart.surface === 'asphalt';
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!input.drift || fSpeed < 105) {
      // Release: a charged drift fires the mini-turbo.
      if (kart.driftCharge >= 0.55) { startBoost(kart, 0.55 + kart.driftCharge * 0.5); events.miniTurbo = true; }
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.4, kart.driftCharge + dt * 0.85);
      events.sparks = kart.driftCharge < 0.55 ? 1 : kart.driftCharge < 1.0 ? 2 : 3;
    }
  }
  const steerRate = (kart.drifting ? 2.55 : 1.95) * speedFactor;
  kart.angle += input.steer * steerRate * dt * (fSpeed < 0 ? -1 : 1);

  // Grip: lateral velocity dies fast normally, slides while drifting.
  const grip = kart.drifting ? 2.1 : 9.5;
  lSpeed *= Math.exp(-grip * dt);
  if (kart.drifting) lSpeed += kart.driftDir * 150 * dt;

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fSpeed - nfy * lSpeed;
  kart.vy = nfy * fSpeed + nfx * lSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speedKmh = Math.round(Math.abs(fSpeed) * 0.45);
  events.dust = kart.surface !== 'asphalt' && Math.abs(fSpeed) > 90;

  // Cactus bump: prickly, slows you, never spins you.
  for (const c of CACTI) {
    const dx = kart.x - c.x, dy = kart.y - c.y, r = 20 * c.size + 16;
    if (dx * dx + dy * dy < r * r) {
      const d = Math.hypot(dx, dy) || 1;
      kart.x = c.x + (dx / d) * r; kart.y = c.y + (dy / d) * r;
      kart.vx *= 0.45; kart.vy *= 0.45;
      events.cactusHit = true;
      break;
    }
  }
  return events;
}
