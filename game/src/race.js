// race.js — race state machine: grid, countdown, laps, positions, finish.
// One race object holds everything render/hud need to draw a frame.

import { SAMPLE_COUNT, TOTAL_LAPS } from './track.js';
import { createKart, updateKartPhysics } from './karts.js';
import { aiInput, aiWantsItem } from './ai.js';
import { createItemBoxes, updateItems, useItem } from './items.js';

export function createRace() {
  const karts = [];
  for (let i = 0; i < 6; i++) karts.push(createKart(i, i, i === 0));
  const race = {
    karts, player: karts[0],
    phase: 'title',            // title | countdown | racing | finished
    countdown: 3.6, time: 0, finishOrder: [],
    boxes: createItemBoxes(), shells: [], slicks: [],
    particles: [], toasts: [], banner: null, shake: 0,
    bestLap: null, lastLapStart: 0, playerLapTimes: [],
  };
  race.burst = (x, y, color, count, speed = 190) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.85);
      race.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.45 + Math.random() * 0.5, age: 0, color, size: 3 + Math.random() * 5, gravity: 0,
      });
    }
  };
  updatePositions(race);
  return race;
}

export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdown = 3.6;
  race.time = 0;
}

// Progress is measured in centerline samples from the start line, so one
// lap is SAMPLE_COUNT and the finish is TOTAL_LAPS * SAMPLE_COUNT.
function updateProgress(kart) {
  const prevIdx = ((Math.round(kart.progress) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  let delta = kart.trackIdx - prevIdx;
  if (delta > SAMPLE_COUNT / 2) delta -= SAMPLE_COUNT;
  if (delta < -SAMPLE_COUNT / 2) delta += SAMPLE_COUNT;
  // A shortcut legitimately jumps progress forward; cap wild teleports.
  kart.progress += Math.max(-40, Math.min(90, delta));
}

export function updatePositions(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  race.standings = sorted;
}

function emitKartEffects(race, kart, events, dt) {
  const backX = kart.x - Math.cos(kart.angle) * 26;
  const backY = kart.y - Math.sin(kart.angle) * 26;
  if (events.sparks) {
    const color = events.sparks === 1 ? '#ffe066' : events.sparks === 2 ? '#4dc3ff' : '#ff8c1a';
    for (let i = 0; i < 3; i++) {
      race.particles.push({
        x: backX + (Math.random() - 0.5) * 22, y: backY + (Math.random() - 0.5) * 22,
        vx: -kart.vx * 0.25 + (Math.random() - 0.5) * 130,
        vy: -kart.vy * 0.25 + (Math.random() - 0.5) * 130,
        life: 0.32, age: 0, color, size: 4.5, gravity: 0,
      });
    }
  }
  if (kart.boostTimer > 0 && Math.random() < 0.85) {
    race.particles.push({
      x: backX, y: backY,
      vx: -Math.cos(kart.angle) * 260 + (Math.random() - 0.5) * 60,
      vy: -Math.sin(kart.angle) * 260 + (Math.random() - 0.5) * 60,
      life: 0.3, age: 0, color: Math.random() < 0.5 ? '#ff8c1a' : '#ffd23f', size: 9, gravity: 0,
    });
  }
  if (events.dust && Math.random() < 0.7) {
    race.particles.push({
      x: backX, y: backY, vx: -kart.vx * 0.2, vy: -kart.vy * 0.2 - 24,
      life: 0.55, age: 0, color: 'rgba(214,178,120,0.75)', size: 10, gravity: -60,
    });
  }
  if (events.miniTurbo && kart.isPlayer) race.toasts.push({ text: 'MINI-TURBO!', t: 0 });
  if (events.cactusHit && kart.isPlayer) race.shake = Math.max(race.shake, 0.25);
}

export function updateRace(race, playerInput, dt) {
  race.toasts = race.toasts.filter((t) => (t.t += dt) < 1.7);
  race.shake = Math.max(0, race.shake - dt);
  for (const p of race.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.gravity || 0) * dt;
  }
  race.particles = race.particles.filter((p) => p.age < p.life);

  if (race.phase === 'title') return;

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.banner = { text: 'GO!', sub: '3 laps — first across the line wins', t: 0, life: 1.4 };
    }
    return;
  }

  race.time += dt;
  if (race.banner) { race.banner.t += dt; if (race.banner.t > race.banner.life) race.banner = null; }

  for (const kart of race.karts) {
    if (kart.shieldTimer > 0) kart.shieldTimer -= dt;
    let input;
    if (kart.isPlayer) {
      input = race.phase === 'finished' ? { throttle: 0.4, steer: 0, drift: false } : playerInput;
      if (playerInput.useItem && race.phase === 'racing') {
        const toast = useItem(kart, race);
        if (toast) race.toasts.push({ text: toast, t: 0 });
      }
    } else {
      input = aiInput(kart, race, dt);
      if (race.phase === 'racing' && aiWantsItem(kart, race, dt)) useItem(kart, race);
    }
    const events = updateKartPhysics(kart, input, dt);
    emitKartEffects(race, kart, events, dt);
    updateProgress(kart);

    const newLap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(kart.progress / SAMPLE_COUNT) + 1));
    if (newLap > kart.lap) {
      kart.lap = newLap;
      if (kart.isPlayer) {
        const lapTime = race.time - race.lastLapStart;
        race.playerLapTimes.push(lapTime);
        if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
        race.lastLapStart = race.time;
        race.banner = {
          text: newLap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${newLap}/${TOTAL_LAPS}`,
          sub: `last lap ${formatTime(lapTime)}`, t: 0, life: 1.6,
        };
      }
    }
    if (!kart.finished && kart.progress >= TOTAL_LAPS * SAMPLE_COUNT) {
      kart.finished = true;
      kart.finishTime = race.time;
      race.finishOrder.push(kart);
      race.burst(kart.x, kart.y, kart.def.color, 26, 260);
      if (kart.isPlayer) {
        race.phase = 'finished';
        race.banner = null;
        confetti(race, kart.x, kart.y);
      } else if (race.phase === 'racing') {
        race.toasts.push({ text: `${kart.def.name} FINISHED`, t: 0 });
      }
    }
  }

  updateItems(race, dt);
  updatePositions(race);
}

export function confetti(race, x, y) {
  const colors = ['#ffcf3f', '#e63b2e', '#2e9be6', '#2fbf71', '#9b59d0', '#ff7a1a'];
  for (let i = 0; i < 130; i++) {
    race.particles.push({
      x: x + (Math.random() - 0.5) * 560, y: y - 60 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 130,
      life: 2.6 + Math.random() * 1.6, age: Math.random() * 0.5,
      color: colors[i % colors.length], size: 6 + Math.random() * 6, gravity: 55, confetti: true,
    });
  }
}

export function formatTime(seconds) {
  if (seconds == null || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th'][n - 1] || `${n}th`;
}
