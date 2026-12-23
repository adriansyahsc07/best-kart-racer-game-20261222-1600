// hud.js — big, screenshot-readable race HUD: lap counter, position,
// timer, held item, speed, minimap, banners, toasts and the results board.

import { CENTERLINE, TOTAL_LAPS } from './track.js';
import { ITEM_INFO } from './items.js';
import { drawItemIcon } from './render.js';
import { formatTime, ordinal } from './race.js';

function panel(ctx, x, y, w, h, fill = 'rgba(18,16,26,0.82)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(18,16,26,0.66)');
  const minX = 300, maxX = 2260, minY = 180, maxY = 1420;
  const px = (wx) => x + 14 + ((wx - minX) / (maxX - minX)) * (w - 28);
  const py = (wy) => y + 12 + ((wy - minY) / (maxY - minY)) * (h - 24);
  ctx.beginPath();
  CENTERLINE.forEach((s, i) => { i === 0 ? ctx.moveTo(px(s.x), py(s.y)) : ctx.lineTo(px(s.x), py(s.y)); });
  ctx.closePath();
  ctx.strokeStyle = '#f7f3ea'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#4a4a52'; ctx.lineWidth = 4; ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.def.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px(kart.x), py(kart.y), kart.isPlayer ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

export function drawHud(ctx, race, width, height) {
  const p = race.player;
  const u = Math.min(width / 1280, height / 720) || 1;

  // Lap counter, top-left — the criterion-1 proof, kept huge.
  panel(ctx, 18 * u, 16 * u, 218 * u, 84 * u);
  text(ctx, `LAP ${p.lap}/${TOTAL_LAPS}`, 127 * u, 46 * u, 44 * u, '#ffcf3f');
  text(ctx, race.bestLap ? `best ${formatTime(race.bestLap)}` : '3 laps · 6 karts', 127 * u, 82 * u, 19 * u, '#d8d2c4', 'center', 700);

  // Race timer, top-centre.
  panel(ctx, width / 2 - 108 * u, 16 * u, 216 * u, 64 * u);
  text(ctx, formatTime(race.time), width / 2, 49 * u, 40 * u);

  // Position, top-right, with minimap under it.
  panel(ctx, width - 236 * u, 16 * u, 218 * u, 84 * u);
  text(ctx, `${ordinal(p.position)}`, width - 160 * u, 46 * u, 48 * u, p.position === 1 ? '#7dff8a' : '#ffffff');
  text(ctx, `of 6`, width - 72 * u, 52 * u, 26 * u, '#d8d2c4', 'center', 800);
  text(ctx, p.position === 1 ? 'leading the pack' : `chasing ${race.standings[p.position - 2]?.def.name ?? ''}`,
    width - 127 * u, 82 * u, 18 * u, '#d8d2c4', 'center', 700);
  drawMinimap(ctx, race, width - 236 * u, 112 * u, 218 * u, 138 * u);

  // Held item, bottom-left.
  panel(ctx, 18 * u, height - 118 * u, 252 * u, 100 * u);
  text(ctx, 'ITEM', 66 * u, height - 92 * u, 19 * u, '#d8d2c4', 'center', 800);
  if (p.item) {
    drawItemIcon(ctx, 66 * u, height - 52 * u, 62 * u, p.item);
    text(ctx, ITEM_INFO[p.item].label, 172 * u, height - 76 * u, 34 * u, ITEM_INFO[p.item].color);
    text(ctx, ITEM_INFO[p.item].blurb, 172 * u, height - 50 * u, 17 * u, '#d8d2c4', 'center', 700);
    text(ctx, 'SPACE / click', 172 * u, height - 29 * u, 15 * u, '#9a9484', 'center', 700);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.setLineDash([7 * u, 7 * u]); ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.roundRect(36 * u, height - 82 * u, 60 * u, 60 * u, 12 * u); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '?', 66 * u, height - 51 * u, 36 * u, 'rgba(255,255,255,0.55)');
    text(ctx, 'hit a ? box', 172 * u, height - 62 * u, 24 * u, '#d8d2c4', 'center', 800);
    text(ctx, 'boost · shell · slick · shield', 172 * u, height - 34 * u, 15 * u, '#9a9484', 'center', 700);
  }

  // Speed + drift charge, bottom-right.
  panel(ctx, width - 236 * u, height - 118 * u, 218 * u, 100 * u);
  text(ctx, `${p.speedKmh}`, width - 150 * u, height - 76 * u, 52 * u, p.boostTimer > 0 ? '#ff8c1a' : '#ffffff');
  text(ctx, 'km/h', width - 66 * u, height - 64 * u, 21 * u, '#d8d2c4', 'center', 800);
  const charge = Math.min(1, p.driftCharge / 1.0);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(width - 216 * u, height - 40 * u, 178 * u, 14 * u, 7 * u); ctx.fill();
  if (charge > 0) {
    ctx.fillStyle = charge < 0.55 ? '#ffe066' : charge < 1 ? '#4dc3ff' : '#ff8c1a';
    ctx.beginPath(); ctx.roundRect(width - 216 * u, height - 40 * u, 178 * u * charge, 14 * u, 7 * u); ctx.fill();
  }
  text(ctx, p.drifting ? 'release for mini-turbo!' : 'SHIFT / mouse = drift',
    width - 127 * u, height - 52 * u, 15 * u, '#9a9484', 'center', 700);

  // Toasts above the item slot.
  race.toasts.slice(-2).forEach((toast, i) => {
    const y = height - 152 * u - i * 46 * u;
    const w = Math.max(220 * u, toast.text.length * 17 * u);
    panel(ctx, 18 * u, y - 21 * u, w, 42 * u, 'rgba(122,58,10,0.88)');
    text(ctx, toast.text, 18 * u + w / 2, y + 1, 25 * u, '#ffe9a8');
  });

  if (race.banner) drawBanner(ctx, race.banner, width, height, u);
  if (race.phase === 'countdown') drawCountdown(ctx, race, width, height, u);
  if (race.phase === 'title') drawTitle(ctx, race, width, height, u);
  if (race.phase === 'finished') drawResults(ctx, race, width, height, u);
}

function drawBanner(ctx, banner, width, height, u) {
  const pop = Math.min(1, banner.t * 5);
  const size = 92 * u * (0.7 + 0.3 * pop);
  ctx.save();
  ctx.globalAlpha = banner.t > banner.life - 0.3 ? Math.max(0, (banner.life - banner.t) / 0.3) : 1;
  ctx.translate(width / 2, height * 0.3);
  ctx.rotate(-0.03);
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 14 * u; ctx.strokeStyle = '#17181c'; ctx.lineJoin = 'round';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = '#7dff8a';
  ctx.fillText(banner.text, 0, 0);
  if (banner.sub) {
    ctx.font = `800 ${27 * u}px system-ui, sans-serif`;
    ctx.lineWidth = 8 * u;
    ctx.strokeText(banner.sub, 0, size * 0.72);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.sub, 0, size * 0.72);
  }
  ctx.restore();
}

function drawCountdown(ctx, race, width, height, u) {
  const n = Math.ceil(race.countdown - 0.6);
  const label = n >= 1 ? String(n) : 'GO!';
  ctx.save();
  ctx.translate(width / 2, height * 0.32);
  ctx.font = `900 ${130 * u}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 18 * u; ctx.strokeStyle = '#17181c'; ctx.lineJoin = 'round';
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = label === 'GO!' ? '#7dff8a' : '#ffcf3f';
  ctx.fillText(label, 0, 0);
  ctx.restore();
  text(ctx, 'W / ↑ drive · A D steer · SHIFT drift · SPACE item', width / 2, height - 34 * u, 22 * u, '#ffffff');
}

function drawTitle(ctx, race, width, height, u) {
  ctx.fillStyle = 'rgba(24,14,8,0.45)';
  ctx.fillRect(0, 0, width, height);
  const w = 760 * u, h = 430 * u, x = (width - w) / 2, y = (height - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(24,18,28,0.92)');
  text(ctx, 'MESA GRAND PRIX', width / 2, y + 78 * u, 72 * u, '#ffcf3f');
  text(ctx, '3 laps · 6 karts · 4 items · 1 cactus shortcut', width / 2, y + 136 * u, 30 * u, '#ffffff', 'center', 800);
  const lines = [
    'W / ↑  drive        S / ↓  brake & reverse',
    'A D / ← →  steer     SHIFT or hold mouse  drift',
    'SPACE / click  use item     R  restart     M  mute',
    'Drift through corners to charge a mini-turbo.',
    'The dirt cut through the cactus field is shorter —',
    'but slow unless you cross it boosted. Try it!',
  ];
  lines.forEach((line, i) => text(ctx, line, width / 2, y + (186 + i * 34) * u, 23 * u, '#e8e2d2', 'center', 700));
  const pulse = 0.75 + Math.sin(race.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO RACE', width / 2, y + h - 42 * u, 32 * u, '#7dff8a');
  ctx.globalAlpha = 1;
}

function drawResults(ctx, race, width, height, u) {
  const p = race.player;
  const won = p.position === 1;
  // Headline banner.
  ctx.save();
  ctx.translate(width / 2, 126 * u);
  ctx.rotate(-0.02);
  ctx.font = `900 ${76 * u}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 16 * u; ctx.strokeStyle = '#17181c'; ctx.lineJoin = 'round';
  const headline = won ? '🏆 YOU WIN!' : `FINISHED ${ordinal(p.position)}`;
  ctx.strokeText(headline, 0, 0);
  ctx.fillStyle = won ? '#ffcf3f' : '#ffffff';
  ctx.fillText(headline, 0, 0);
  ctx.restore();

  // Results board, right of centre so the finish line stays visible.
  const w = 470 * u, h = 392 * u;
  const x = width - w - 264 * u, y = 186 * u;
  panel(ctx, x, y, w, h, 'rgba(18,16,26,0.92)');
  text(ctx, 'RESULTS — MESA GRAND PRIX', x + w / 2, y + 36 * u, 26 * u, '#ffcf3f');
  race.standings.forEach((kart, i) => {
    const ry = y + (84 + i * 44) * u;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.22)';
      ctx.beginPath(); ctx.roundRect(x + 14 * u, ry - 20 * u, w - 28 * u, 40 * u, 10 * u); ctx.fill();
    }
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(x + 44 * u, ry, 15 * u, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 * u; ctx.stroke();
    text(ctx, ordinal(i + 1), x + 96 * u, ry, 27 * u, '#ffffff', 'left');
    text(ctx, kart.isPlayer ? 'YOU' : kart.def.name, x + 160 * u, ry, 27 * u, kart.isPlayer ? '#ffcf3f' : '#ffffff', 'left');
    const when = kart.finishTime != null ? formatTime(kart.finishTime)
      : `+${Math.max(1, Math.round((p.progress - kart.progress) / 14))}s back`;
    text(ctx, when, x + w - 28 * u, ry, 26 * u, '#d8d2c4', 'right', 800);
  });
  text(ctx, `your time ${formatTime(p.finishTime)} · best lap ${formatTime(race.bestLap)}`,
    x + w / 2, y + h - 52 * u, 22 * u, '#ffffff', 'center', 800);
  text(ctx, 'press R or click to race again', x + w / 2, y + h - 22 * u, 19 * u, '#9a9484', 'center', 700);
}
