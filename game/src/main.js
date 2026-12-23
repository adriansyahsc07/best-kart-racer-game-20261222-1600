// main.js — boot, keyboard + mouse input, and the game loop.
// Mesa Grand Prix: 3 laps, 6 karts, 4 items, 1 cactus shortcut.

import { createRace, startCountdown, updateRace } from './race.js';
import { followCamera, cameraFor, drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { applyShot } from './shots.js';
import { initAudio, updateEngine, playJingle, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let race = createRace();
const keys = new Set();
let mouseDown = false;
let useItemQueued = false;
let lastCountdownBeep = 4;

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) applyShot(race, shot);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

function restart() {
  race = createRace();
  startCountdown(race);
  lastCountdownBeep = 4;
  status.textContent = 'Race started. 3 laps against 5 rivals.';
}

function confirm() {
  initAudio();
  if (race.phase === 'title') { startCountdown(race); lastCountdownBeep = 4; }
  else if (race.phase === 'finished') restart();
}

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  initAudio();
  if (e.code === 'Enter') confirm();
  if (e.code === 'KeyR' && race.phase !== 'title') restart();
  if (e.code === 'KeyM') status.textContent = toggleMute() ? 'Sound muted.' : 'Sound on.';
  if (e.code === 'Space' || e.code === 'KeyE') {
    if (race.phase === 'title' || race.phase === 'finished') confirm();
    else useItemQueued = true;
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', () => {
  mouseDown = true;
  initAudio();
  if (race.phase === 'title' || race.phase === 'finished') confirm();
  else useItemQueued = true;
});
addEventListener('pointerup', () => { mouseDown = false; });

function readInput() {
  const up = keys.has('KeyW') || keys.has('ArrowUp');
  const down = keys.has('KeyS') || keys.has('ArrowDown');
  const left = keys.has('KeyA') || keys.has('ArrowLeft');
  const right = keys.has('KeyD') || keys.has('ArrowRight');
  const input = {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || mouseDown,
    useItem: useItemQueued,
  };
  useItemQueued = false;
  return input;
}

let last = performance.now();
let announced = '';
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const width = canvas.width, height = canvas.height;

  if (shot) {
    // Screenshot states are frozen: draw the staged frame as-is.
    const cam = cameraFor(race, width, height);
    drawWorld(ctx, race, cam);
    drawHud(ctx, race, width, height);
    return;
  }

  const before = race.phase;
  const prevItem = race.player.item;
  const prevSpin = race.player.spinTimer;
  updateRace(race, readInput(), dt);

  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown - 0.6);
    if (n >= 1 && n < lastCountdownBeep) { lastCountdownBeep = n; playJingle('count'); }
  }
  if (before === 'countdown' && race.phase === 'racing') playJingle('go');
  if (!prevItem && race.player.item) playJingle('pickup');
  if (prevItem && !race.player.item && prevItem === 'boost') playJingle('boost');
  if (prevSpin <= 0 && race.player.spinTimer > 0) playJingle('spin');
  if (before !== 'finished' && race.phase === 'finished') {
    playJingle(race.player.position === 1 ? 'win' : 'spin');
  }
  updateEngine(race.player.speedKmh, race.phase === 'racing');

  const note = race.phase === 'racing'
    ? `Lap ${race.player.lap} of 3, position ${race.player.position} of 6.`
    : race.phase;
  if (note !== announced) { announced = note; status.textContent = note; }

  const cam = followCamera(race, width, height, dt);
  drawWorld(ctx, race, cam);
  drawHud(ctx, race, width, height);
}
requestAnimationFrame(frame);
