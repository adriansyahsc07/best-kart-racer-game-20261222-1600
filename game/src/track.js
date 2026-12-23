// track.js — Mesa Grand Prix circuit geometry: centerline, surface tests,
// the cactus-field shortcut, grid slots, item-box rows and fixed scenery.

export const TRACK_WIDTH = 210;
export const HALF_WIDTH = TRACK_WIDTH / 2;
export const TOTAL_LAPS = 3;

// Control points of the closed desert circuit (world units, y down).
// Start/finish sits on the long bottom straight; racing runs clockwise
// on screen: east along the bottom, up the east climb, west across the
// mesa top, then the cactus hairpin and the S-bend back home.
const CONTROL_POINTS = [
  [1150, 1280], [1600, 1260], [1960, 1150], [2140, 880],
  [2080, 580], [1820, 380], [1420, 300], [1020, 320],
  [640, 420], [430, 660], [420, 940], [620, 1120],
  [700, 1280], [1150, 1280],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense sampled centerline. Each sample: {x, y, tx, ty} (unit tangent).
export const CENTERLINE = (() => {
  const pts = CONTROL_POINTS.slice(0, -1);
  const n = pts.length, per = 36, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / per);
      out.push({ x, y, tx: 1, ty: 0 });
    }
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[(i - 1 + out.length) % out.length], b = out[(i + 1) % out.length];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    out[i].tx = dx / len; out[i].ty = dy / len;
  }
  return out;
})();

export const SAMPLE_COUNT = CENTERLINE.length;

// Point at fractional lap position `frac` (0 = start line), offset sideways
// by `lateral` units (positive = right of travel direction).
export function pointAt(frac, lateral = 0) {
  const idx = ((Math.floor(frac * SAMPLE_COUNT) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  const s = CENTERLINE[idx];
  return { x: s.x - s.ty * lateral, y: s.y + s.tx * lateral, tx: s.tx, ty: s.ty, idx };
}

export function angleAt(frac) {
  const p = pointAt(frac);
  return Math.atan2(p.ty, p.tx);
}

// Nearest centerline sample to (x, y). Searches a window around `hint`
// first (karts move little per frame), falls back to a full scan.
export function nearestOnTrack(x, y, hint = -1) {
  let best = -1, bestD2 = Infinity;
  const scan = (i) => {
    const s = CENTERLINE[((i % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT];
    const d2 = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; best = ((i % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT; }
  };
  if (hint >= 0) {
    for (let d = -70; d <= 70; d++) scan(hint + d);
    if (bestD2 < 320 * 320) return { idx: best, dist: Math.sqrt(bestD2) };
  }
  best = -1; bestD2 = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i++) scan(i);
  return { idx: best, dist: Math.sqrt(bestD2) };
}

// The shortcut: a dirt cut across the cactus field inside the west hairpin.
// It rejoins the circuit past the S-bend entry, so it saves real distance
// but the dirt (and the cacti) punish anyone who crosses it slowly.
export const SHORTCUT_PATH = [
  pointAt(0.658, -40), { x: 560, y: 830 }, { x: 700, y: 1010 },
  { x: 820, y: 1140 }, pointAt(0.95, -30),
].map((p) => ({ x: p.x, y: p.y }));

function distanceToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
}

export function distanceToShortcut(x, y) {
  let best = Infinity;
  for (let i = 0; i < SHORTCUT_PATH.length - 1; i++) {
    best = Math.min(best, distanceToSegment(x, y, SHORTCUT_PATH[i], SHORTCUT_PATH[i + 1]));
  }
  return best;
}

// Surface under a point: 'asphalt' | 'dirt' (shortcut) | 'sand' (off-road).
export function surfaceAt(x, y, hint = -1) {
  const near = nearestOnTrack(x, y, hint);
  if (near.dist <= HALF_WIDTH) return { surface: 'asphalt', idx: near.idx, dist: near.dist };
  if (distanceToShortcut(x, y) <= 62) return { surface: 'dirt', idx: near.idx, dist: near.dist };
  return { surface: 'sand', idx: near.idx, dist: near.dist };
}

// Starting grid: two columns, three rows, just behind the start line.
// Slot 0 is pole position (front-left); the player starts there.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const back = 0.01 + row * 0.017;           // fraction of a lap behind the line
  const lateral = col === 0 ? -46 : 46;
  const p = pointAt(1 - back, lateral);
  return { x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx), idx: p.idx };
}

// Item-box rows: four glowing boxes across the track at four lap fractions.
export const ITEM_BOX_ROWS = [0.14, 0.38, 0.6, 0.93];
export function itemBoxSpots() {
  const spots = [];
  for (const frac of ITEM_BOX_ROWS) {
    for (const lateral of [-68, -23, 23, 68]) {
      const p = pointAt(frac, lateral);
      spots.push({ x: p.x, y: p.y, frac, lateral });
    }
  }
  return spots;
}

// Deterministic scenery (seeded, so screenshots and races match).
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const CACTI = (() => {
  const rand = seededRandom(20261223), out = [];
  // Dense field inside the hairpin, around the shortcut dirt.
  for (let i = 0; i < 90 && out.length < 30; i++) {
    const x = 500 + rand() * 560, y = 700 + rand() * 560;
    if (nearestOnTrack(x, y).dist > HALF_WIDTH + 26 && distanceToShortcut(x, y) > 72) {
      out.push({ x, y, size: 0.5 + rand() * 0.55, arms: rand() > 0.35 });
    }
  }
  // Sparse cacti everywhere else in the desert.
  for (let i = 0; i < 260 && out.length < 120; i++) {
    const x = 60 + rand() * 2400, y = 40 + rand() * 1520;
    if (nearestOnTrack(x, y).dist > HALF_WIDTH + 34 && distanceToShortcut(x, y) > 60) {
      out.push({ x, y, size: 0.45 + rand() * 0.6, arms: rand() > 0.3 });
    }
  }
  return out;
})();

export const ROCKS = (() => {
  const rand = seededRandom(777), out = [];
  for (let i = 0; i < 300 && out.length < 70; i++) {
    const x = 40 + rand() * 2460, y = 30 + rand() * 1560;
    if (nearestOnTrack(x, y).dist > HALF_WIDTH + 18) {
      out.push({ x, y, r: 7 + rand() * 20, shade: rand() });
    }
  }
  return out;
})();

// Flat-top mesas: layered polygons with strata bands, infield and horizon.
export const MESAS = [
  { x: 1250, y: 760, w: 620, h: 330, seed: 3 },   // big infield mesa
  { x: 2350, y: 240, w: 520, h: 260, seed: 5 },
  { x: 180, y: 180, w: 460, h: 230, seed: 8 },
  { x: 1500, y: 1520, w: 700, h: 240, seed: 11 },
  { x: 120, y: 1400, w: 420, h: 220, seed: 13 },
];

export const WORLD = { minX: -80, minY: -60, maxX: 2620, maxY: 1660 };
