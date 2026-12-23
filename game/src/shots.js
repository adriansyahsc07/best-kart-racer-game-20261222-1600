// shots.js — deterministic screenshot states (?shot=1..4&seed=1).
// Each state stages a real race moment with the game's own objects so the
// four screenshots prove: grid + GO, item boxes + drift, cactus shortcut
// + shell, and crossing the finish first with the results board.

import { pointAt, angleAt, SAMPLE_COUNT, TOTAL_LAPS } from './track.js';
import { updatePositions, confetti, formatTime } from './race.js';

function place(kart, frac, lateral, lapProgress, speed = 0) {
  const p = pointAt(frac, lateral);
  kart.x = p.x; kart.y = p.y;
  kart.angle = Math.atan2(p.ty, p.tx);
  kart.trackIdx = p.idx;
  kart.progress = lapProgress;
  kart.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(lapProgress / SAMPLE_COUNT) + 1));
  kart.vx = Math.cos(kart.angle) * speed;
  kart.vy = Math.sin(kart.angle) * speed;
  kart.speedKmh = Math.round(Math.abs(speed) * 0.45);
}

function freeze(race, time) {
  race.phase = 'racing';
  race.time = time;
  race.banner = null;
  race.toasts = [];
  updatePositions(race);
}

export function applyShot(race, shot) {
  const [you, ruby, azure, jade, violet, ember] = race.karts;
  race.particles = [];
  race.shells = [];
  race.slicks = [];

  if (shot === 1) {
    // Cover: full starting grid under the FINISH arch, GO banner up.
    // Karts already sit on their grid slots from createRace.
    race.karts.forEach((kart, i) => { kart.progress = -8 - Math.floor(i / 2) * 12; kart.lap = 1; });
    freeze(race, 0.4);
    race.banner = { text: 'GO!', sub: '3 laps — first across the line wins', t: 0.25, life: 1.4 };
    you.item = null;
    // Frame the grid and the arch, mesa country behind.
    race.camX = you.x + 105; race.camY = you.y - 175;
  } else if (shot === 2) {
    // Mid-race: drifting toward the item-box row at 42% of the lap,
    // boost in hand, sparks flying, Ruby just ahead (you are 2nd).
    const base = Math.floor(0.345 * SAMPLE_COUNT);
    place(you, 0.345, -34, base, 288);
    you.angle = angleAt(0.345) + 0.34;                 // drift attitude
    you.drifting = true; you.driftDir = 1; you.driftCharge = 0.82;
    you.item = 'boost';
    place(ruby, 0.362, 30, base + 8, 278);
    place(azure, 0.328, 44, base - 8, 272);
    place(jade, 0.312, -52, base - 15, 266);
    place(violet, 0.3, 10, base - 21, 260);
    place(ember, 0.288, -20, base - 27, 254);
    freeze(race, 7.2);
    race.toasts = [{ text: 'GOT BOOST!', t: 0.3 }];
    // Drift sparks in the charged blue stage.
    for (let i = 0; i < 26; i++) {
      race.particles.push({
        x: you.x - Math.cos(you.angle) * 26 + (Math.sin(i * 7.3) * 26),
        y: you.y - Math.sin(you.angle) * 26 + (Math.cos(i * 5.1) * 26),
        vx: 0, vy: 0, life: 1, age: i / 40, color: i % 3 ? '#4dc3ff' : '#ffe066', size: 5, gravity: 0,
      });
    }
    race.camX = you.x - 130; race.camY = you.y + 30;
  } else if (shot === 3) {
    // Shortcut: cutting the cactus field on lap 2, shell in flight at
    // Ruby, who took the long way around the hairpin.
    const base = SAMPLE_COUNT + Math.floor(0.66 * SAMPLE_COUNT);
    you.x = 640; you.y = 930;
    you.angle = Math.atan2(1010 - 830, 700 - 560);
    you.trackIdx = pointAt(0.8).idx;
    you.progress = base + 34;
    you.lap = 2;
    you.surface = 'dirt';
    you.boostTimer = 1.1;
    you.vx = Math.cos(you.angle) * 395; you.vy = Math.sin(you.angle) * 395;
    you.speedKmh = 178;
    you.item = null;
    place(ruby, 0.845, -18, base + 46, 284);
    place(azure, 0.775, 40, base + 12, 276);
    place(jade, 0.745, -44, base - 2, 270);
    place(violet, 0.715, 26, base - 14, 264);
    place(ember, 0.688, -8, base - 25, 258);
    freeze(race, 38.6);
    race.shells.push({
      x: you.x + Math.cos(you.angle) * 150, y: you.y + Math.sin(you.angle) * 150,
      angle: you.angle, speed: 540, owner: you, age: 0.4, life: 6,
    });
    race.toasts = [{ text: 'SHELL FIRED!', t: 0.3 }];
    // Boost flames + dirt dust behind the kart.
    for (let i = 0; i < 22; i++) {
      race.particles.push({
        x: you.x - Math.cos(you.angle) * (30 + i * 4) + Math.sin(i * 9.1) * 13,
        y: you.y - Math.sin(you.angle) * (30 + i * 4) + Math.cos(i * 6.7) * 13,
        vx: 0, vy: 0, life: 1, age: i / 34,
        color: i < 9 ? (i % 2 ? '#ff8c1a' : '#ffd23f') : 'rgba(214,178,120,0.8)',
        size: i < 9 ? 10 : 12, gravity: 0,
      });
    }
    race.camX = you.x + 170; race.camY = you.y - 70;
  } else if (shot === 4) {
    // Finish: crossing the checkered line first on lap 3, results board
    // up, confetti falling, final time on the clock.
    const finish = TOTAL_LAPS * SAMPLE_COUNT;
    place(you, 0.009, -30, finish + 2, 296);
    you.finished = true;
    you.finishTime = 58.4;
    you.lap = 3;
    you.item = 'shield';
    place(ruby, 0.98, 34, finish - 9, 288);
    place(azure, 0.97, -46, finish - 14, 282);
    place(jade, 0.96, 8, finish - 19, 278);
    place(violet, 0.95, -24, finish - 23, 272);
    place(ember, 0.94, 48, finish - 28, 266);
    for (const k of race.karts.slice(1)) { k.lap = 3; k.finished = false; k.finishTime = null; }
    race.bestLap = 18.7;
    race.finishOrder = [you];
    freeze(race, 58.4);
    race.phase = 'finished';
    updatePositions(race);
    confetti(race, you.x + 120, you.y - 40);
    for (const p of race.particles) p.age = Math.min(p.age, 0.35);
    // Keep the line + kart left of the results board.
    race.camX = you.x + 205; race.camY = you.y - 120;
  }
  return race;
}

export { formatTime };
