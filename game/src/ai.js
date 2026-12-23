// ai.js — rival drivers: follow a racing line with a personal lateral
// offset, brake for sharp bends, dodge slicks, rubber-band gently so the
// pack stays a race instead of a parade.

import { CENTERLINE, SAMPLE_COUNT } from './track.js';
import { forwardSpeed } from './karts.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// How sharply the track bends `ahead` samples in front of `idx`.
function bendAhead(idx, ahead) {
  const a = CENTERLINE[idx % SAMPLE_COUNT];
  const b = CENTERLINE[(idx + ahead) % SAMPLE_COUNT];
  return Math.abs(wrapAngle(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx)));
}

export function aiInput(kart, race, dt) {
  const speed = forwardSpeed(kart);
  // Personal line: each rival holds a slightly different offset and
  // drifts it slowly, so they overtake each other on straights.
  kart.aiOffset += Math.sin(race.time * 0.23 + kart.def.name.length * 2.1) * 14 * dt;
  kart.aiOffset = Math.max(-58, Math.min(58, kart.aiOffset));

  const lookAhead = Math.round(16 + Math.abs(speed) * 0.055);
  const target = CENTERLINE[(kart.trackIdx + lookAhead) % SAMPLE_COUNT];
  let tx = target.x - target.ty * kart.aiOffset;
  let ty = target.y + target.tx * kart.aiOffset;

  // Swerve away from a slick lying on the racing line.
  for (const slick of race.slicks) {
    const dx = slick.x - kart.x, dy = slick.y - kart.y;
    if (dx * dx + dy * dy < 150 * 150) { tx += dy * 0.9; ty -= dx * 0.9; }
  }

  const desired = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = wrapAngle(desired - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake when the bend ahead is sharp and we are carrying too much speed.
  const bend = bendAhead(kart.trackIdx, 26);
  const cornerSpeed = bend > 0.85 ? 168 : bend > 0.5 ? 218 : bend > 0.28 ? 262 : 999;
  // Gentle rubber-banding around the player keeps comebacks alive.
  const gap = race.player.progress - kart.progress;
  const band = Math.max(0.9, Math.min(1.1, 1 + gap * 0.00045));
  const throttle = speed > cornerSpeed * band ? -0.35 : 1;

  // Recovery: if barely moving and pointing the wrong way, reverse out.
  if (Math.abs(speed) < 24 && race.phase === 'racing') kart.stuckTimer += dt;
  else kart.stuckTimer = 0;
  if (kart.stuckTimer > 1.2) return { throttle: -1, steer: -steer, drift: false };

  return { throttle, steer, drift: Math.abs(diff) > 0.62 && speed > 215 };
}

// Rivals use their item a beat after picking it up, shells only with a
// target in front, slicks mostly when someone is close behind.
export function aiWantsItem(kart, race, dt) {
  if (!kart.item || kart.spinTimer > 0) return false;
  kart.aiItemDelay -= dt;
  if (kart.aiItemDelay > 0) return false;
  if (kart.item === 'shell') {
    return race.karts.some((k) => k !== kart && k.progress > kart.progress && k.progress - kart.progress < 90);
  }
  if (kart.item === 'slick') {
    return race.karts.some((k) => k !== kart && kart.progress - k.progress > 0 && kart.progress - k.progress < 55);
  }
  return true;
}
