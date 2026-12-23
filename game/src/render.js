// render.js — canvas drawing: desert, mesas, cacti, the circuit with its
// red-and-white edges, shortcut dirt, item boxes, karts and particles.
// Everything is drawn from code; no image assets, no network.

import { CENTERLINE, HALF_WIDTH, SHORTCUT_PATH, CACTI, ROCKS, MESAS, pointAt } from './track.js';
import { ITEM_INFO } from './items.js';

export function cameraFor(race, width, height) {
  const p = race.player;
  const lookX = p.x + Math.cos(p.angle) * 90;
  const lookY = p.y + Math.sin(p.angle) * 90;
  const scale = Math.min(width / 1180, height / 660);
  return { x: race.camX ?? lookX, y: race.camY ?? lookY, scale, width, height };
}

export function followCamera(race, width, height, dt) {
  const p = race.player;
  const tx = p.x + Math.cos(p.angle) * 90 + p.vx * 0.22;
  const ty = p.y + Math.sin(p.angle) * 90 + p.vy * 0.22;
  if (race.camX === undefined) { race.camX = tx; race.camY = ty; }
  const k = Math.min(1, dt * 4.5);
  race.camX += (tx - race.camX) * k;
  race.camY += (ty - race.camY) * k;
  if (race.shake > 0) {
    race.camX += (Math.random() - 0.5) * 14 * race.shake;
    race.camY += (Math.random() - 0.5) * 14 * race.shake;
  }
  return cameraFor(race, width, height);
}

function toScreen(cam, x, y) {
  return [(x - cam.x) * cam.scale + cam.width / 2, (y - cam.y) * cam.scale + cam.height / 2];
}

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function drawDesert(ctx, cam) {
  ctx.fillStyle = '#e8b96f';
  ctx.fillRect(0, 0, cam.width, cam.height);
  // Sand patches + pebble speckle on a world grid (stable while panning).
  const step = 90;
  const x0 = Math.floor((cam.x - cam.width / cam.scale / 2) / step) * step;
  const y0 = Math.floor((cam.y - cam.height / cam.scale / 2) / step) * step;
  const x1 = cam.x + cam.width / cam.scale / 2, y1 = cam.y + cam.height / cam.scale / 2;
  for (let gx = x0; gx < x1; gx += step) {
    for (let gy = y0; gy < y1; gy += step) {
      const h = hash2(gx / step, gy / step);
      const [sx, sy] = toScreen(cam, gx + h * 60, gy + hash2(gy, gx) * 60);
      ctx.fillStyle = h > 0.5 ? 'rgba(255,214,140,0.5)' : 'rgba(201,141,74,0.45)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, (34 + h * 46) * cam.scale, (13 + h * 18) * cam.scale, h * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(150,98,52,0.55)';
      for (let i = 0; i < 4; i++) {
        const px = sx + (hash2(gx + i, gy) - 0.5) * 80 * cam.scale;
        const py = sy + (hash2(gx, gy + i) - 0.5) * 80 * cam.scale;
        ctx.fillRect(px, py, 3.4 * cam.scale, 3.4 * cam.scale);
      }
    }
  }
}

function mesaPolygon(mesa, shrink) {
  const pts = [];
  const w = mesa.w * shrink, h = mesa.h * shrink;
  const wobble = [0.92, 1, 0.97, 1.02, 0.95, 1, 0.9, 0.98];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pts.push([mesa.x + Math.cos(a) * w * 0.5 * wobble[(i + mesa.seed) % 8],
              mesa.y + Math.sin(a) * h * 0.5 * wobble[(i + mesa.seed + 3) % 8]]);
  }
  return pts;
}

function drawMesas(ctx, cam) {
  const bands = ['#a85a34', '#c06a3a', '#cf7c46', '#dd9455', '#eaa96a'];
  for (const mesa of MESAS) {
    // Shadow skirt, then strata layers rising to the flat top.
    for (let layer = 0; layer < bands.length; layer++) {
      const shrink = 1 - layer * 0.09;
      const lift = layer * 22;
      const pts = mesaPolygon(mesa, shrink);
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        const [sx, sy] = toScreen(cam, x, y - lift);
        i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fillStyle = layer === 0 ? 'rgba(120,66,32,0.55)' : bands[layer];
      ctx.fill();
      if (layer === bands.length - 1) {
        ctx.strokeStyle = 'rgba(122,66,30,0.8)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }
}

function traceCenterline(ctx, cam) {
  ctx.beginPath();
  for (let i = 0; i <= CENTERLINE.length; i += 2) {
    const s = CENTERLINE[i % CENTERLINE.length];
    const [sx, sy] = toScreen(cam, s.x, s.y);
    i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
  }
  ctx.closePath();
}

function drawTrack(ctx, cam) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Shortcut dirt first, so the asphalt overlaps its mouths.
  ctx.beginPath();
  SHORTCUT_PATH.forEach((p, i) => {
    const [sx, sy] = toScreen(cam, p.x, p.y);
    i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy);
  });
  ctx.strokeStyle = '#b9824e';
  ctx.lineWidth = 124 * cam.scale;
  ctx.stroke();
  ctx.strokeStyle = '#c98f57';
  ctx.lineWidth = 104 * cam.scale;
  ctx.stroke();
  ctx.setLineDash([16 * cam.scale, 20 * cam.scale]);
  ctx.strokeStyle = 'rgba(122,78,38,0.85)';
  ctx.lineWidth = 5 * cam.scale;
  ctx.stroke();
  ctx.setLineDash([]);

  // Kerbs: white edge, then red dashes over it, then asphalt.
  traceCenterline(ctx, cam);
  ctx.strokeStyle = '#f7f3ea';
  ctx.lineWidth = (HALF_WIDTH * 2 + 36) * cam.scale;
  ctx.stroke();
  traceCenterline(ctx, cam);
  ctx.lineCap = 'butt';
  ctx.setLineDash([46 * cam.scale, 46 * cam.scale]);
  ctx.strokeStyle = '#d63a2a';
  ctx.lineWidth = (HALF_WIDTH * 2 + 36) * cam.scale;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = 'round';
  traceCenterline(ctx, cam);
  ctx.strokeStyle = '#4a4a52';
  ctx.lineWidth = HALF_WIDTH * 2 * cam.scale;
  ctx.stroke();
  // Sun-bleached centre line.
  traceCenterline(ctx, cam);
  ctx.setLineDash([30 * cam.scale, 34 * cam.scale]);
  ctx.strokeStyle = 'rgba(255,210,63,0.9)';
  ctx.lineWidth = 6 * cam.scale;
  ctx.stroke();
  ctx.setLineDash([]);

  drawStartLine(ctx, cam);
  drawGridSlots(ctx, cam);
  drawShortcutSign(ctx, cam);
}

function drawStartLine(ctx, cam) {
  const p = pointAt(0);
  const cols = 8, rows = 3, cellW = (HALF_WIDTH * 2) / cols, cellH = 15;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const lateral = -HALF_WIDTH + cellW * (c + 0.5);
      const along = (r - 1) * cellH;
      const wx = p.x - p.ty * lateral + p.tx * along;
      const wy = p.y + p.tx * lateral + p.ty * along;
      const [sx, sy] = toScreen(cam, wx, wy);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillStyle = (c + r) % 2 ? '#17181c' : '#ffffff';
      ctx.fillRect(-cellH / 2 * cam.scale, -cellW / 2 * cam.scale, cellH * cam.scale, cellW * cam.scale);
      ctx.restore();
    }
  }
  // FINISH arch banner over the line.
  const a = pointAt(0, -HALF_WIDTH - 26), b = pointAt(0, HALF_WIDTH + 26);
  const [ax, ay] = toScreen(cam, a.x, a.y), [bx, by] = toScreen(cam, b.x, b.y);
  ctx.strokeStyle = '#7a4a22';
  ctx.lineWidth = 9 * cam.scale;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 64 * cam.scale); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 64 * cam.scale); ctx.stroke();
  const mx = (ax + bx) / 2, my = (ay + by) / 2 - 64 * cam.scale;
  const ang = Math.atan2(by - ay, bx - ax);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(ang);
  ctx.fillStyle = '#17181c';
  const bw = Math.hypot(bx - ax, by - ay), bh = 54 * cam.scale;
  ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    if (i % 2) ctx.fillRect(-bw / 2 + (bw / 12) * i, -bh / 2, bw / 12, 8 * cam.scale);
    else ctx.fillRect(-bw / 2 + (bw / 12) * i, bh / 2 - 8 * cam.scale, bw / 12, 8 * cam.scale);
  }
  ctx.font = `900 ${33 * cam.scale}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', 0, 1);
  ctx.restore();
}

function drawGridSlots(ctx, cam) {
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 4 * cam.scale;
  for (let slot = 0; slot < 6; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const p = pointAt(1 - (0.01 + row * 0.017), col === 0 ? -46 : 46);
    const [sx, sy] = toScreen(cam, p.x, p.y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    ctx.strokeRect(-34 * cam.scale, -26 * cam.scale, 68 * cam.scale, 52 * cam.scale);
    ctx.restore();
  }
}

function drawShortcutSign(ctx, cam) {
  const [sx, sy] = toScreen(cam, 618, 648);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(0.85);
  ctx.fillStyle = '#7a4a22';
  ctx.fillRect(-4 * cam.scale, 0, 8 * cam.scale, 44 * cam.scale);
  ctx.fillStyle = '#a86a34';
  const w = 172 * cam.scale, h = 42 * cam.scale;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2 - 18 * cam.scale, -h / 2);
  ctx.lineTo(w / 2, 0); ctx.lineTo(w / 2 - 18 * cam.scale, h / 2);
  ctx.lineTo(-w / 2, h / 2); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6e421c'; ctx.lineWidth = 3 * cam.scale; ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = `900 ${23 * cam.scale}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', -6 * cam.scale, 1);
  ctx.restore();
}

function drawCactus(ctx, cam, c) {
  const [sx, sy] = toScreen(cam, c.x, c.y);
  const s = c.size * cam.scale;
  ctx.fillStyle = 'rgba(110,64,30,0.35)';
  ctx.beginPath(); ctx.ellipse(sx + 8 * s, sy + 6 * s, 20 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2e8b57';
  ctx.lineCap = 'round';
  ctx.lineWidth = 15 * s;
  ctx.beginPath(); ctx.moveTo(sx, sy + 16 * s); ctx.lineTo(sx, sy - 26 * s); ctx.stroke();
  if (c.arms) {
    ctx.lineWidth = 10 * s;
    ctx.beginPath(); ctx.moveTo(sx, sy - 4 * s); ctx.lineTo(sx - 17 * s, sy - 4 * s); ctx.lineTo(sx - 17 * s, sy - 20 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy + 4 * s); ctx.lineTo(sx + 17 * s, sy + 4 * s); ctx.lineTo(sx + 17 * s, sy - 13 * s); ctx.stroke();
  }
  ctx.fillStyle = '#ff8fb3';
  ctx.beginPath(); ctx.arc(sx, sy - 30 * s, 5.5 * s, 0, Math.PI * 2); ctx.fill();
}

function drawScenery(ctx, cam) {
  for (const rock of ROCKS) {
    const [sx, sy] = toScreen(cam, rock.x, rock.y);
    if (sx < -60 || sy < -60 || sx > cam.width + 60 || sy > cam.height + 60) continue;
    ctx.fillStyle = rock.shade > 0.5 ? '#b07a4a' : '#96603a';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rock.r * cam.scale, rock.r * 0.72 * cam.scale, rock.shade * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,170,0.5)';
    ctx.beginPath();
    ctx.ellipse(sx - rock.r * 0.3 * cam.scale, sy - rock.r * 0.28 * cam.scale,
      rock.r * 0.45 * cam.scale, rock.r * 0.3 * cam.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of CACTI) {
    const [sx, sy] = toScreen(cam, c.x, c.y);
    if (sx < -70 || sy < -70 || sx > cam.width + 70 || sy > cam.height + 70) continue;
    drawCactus(ctx, cam, c);
  }
}

function drawItemBox(ctx, cam, box, time) {
  if (!box.active) return;
  const [sx, sy] = toScreen(cam, box.x, box.y);
  if (sx < -80 || sy < -80 || sx > cam.width + 80 || sy > cam.height + 80) return;
  const bob = Math.sin(time * 3.4 + box.spin) * 4 * cam.scale;
  const r = 27 * cam.scale;
  const hue = (time * 140 + box.spin * 60) % 360;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(Math.sin(box.spin) * 0.22);
  ctx.shadowColor = `hsl(${hue} 95% 65%)`;
  ctx.shadowBlur = 22 * cam.scale;
  ctx.fillStyle = `hsl(${hue} 90% 58%)`;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5 * cam.scale;
  ctx.beginPath();
  ctx.roundRect(-r, -r, r * 2, r * 2, 10 * cam.scale);
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.roundRect(-r, -r, r * 2, r * 0.9, 10 * cam.scale); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${40 * cam.scale}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2 * cam.scale);
  ctx.restore();
}

export function drawItemIcon(ctx, x, y, size, item) {
  const info = ITEM_INFO[item];
  ctx.save();
  ctx.translate(x, y);
  const s = size / 44;
  ctx.scale(s, s);
  if (item === 'boost') {
    ctx.fillStyle = info.color;
    ctx.beginPath(); ctx.roundRect(-13, -18, 26, 36, 7); ctx.fill();
    ctx.fillStyle = '#8a3c00'; ctx.fillRect(-7, -24, 14, 8);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(3, -12); ctx.lineTo(-8, 3); ctx.lineTo(-1, 3); ctx.lineTo(-4, 14); ctx.lineTo(9, -3); ctx.lineTo(2, -3);
    ctx.closePath(); ctx.fill();
  } else if (item === 'shell') {
    ctx.fillStyle = info.color;
    ctx.beginPath(); ctx.arc(0, 2, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 13, 2 + Math.sin(a) * 13);
      ctx.lineTo(Math.cos(a + 0.32) * 13, 2 + Math.sin(a + 0.32) * 13);
      ctx.lineTo(Math.cos(a + 0.16) * 25, 2 + Math.sin(a + 0.16) * 25);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd9d2';
    ctx.beginPath(); ctx.arc(-6, -5, 6, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'slick') {
    ctx.fillStyle = info.color;
    ctx.beginPath(); ctx.ellipse(0, 7, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-9, -2, 12, 8, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-8, 2, 8, 3.4, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5e2f8a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(4, -6); ctx.quadraticCurveTo(10, -16, 17, -18); ctx.stroke();
  } else if (item === 'shield') {
    ctx.strokeStyle = info.color; ctx.lineWidth = 6;
    ctx.fillStyle = 'rgba(46,155,230,0.3)';
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 14, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  }
  ctx.restore();
}

function drawShell(ctx, cam, shell) {
  const [sx, sy] = toScreen(cam, shell.x, shell.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(shell.angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 5 * cam.scale; ctx.lineCap = 'round';
  for (const off of [-13, 0, 13]) {
    ctx.beginPath();
    ctx.moveTo(-24 * cam.scale, off * cam.scale);
    ctx.lineTo(-58 * cam.scale, off * cam.scale);
    ctx.stroke();
  }
  ctx.restore();
  drawItemIcon(ctx, sx, sy, 56 * cam.scale, 'shell');
}

function drawKart(ctx, cam, kart, time) {
  const [sx, sy] = toScreen(cam, kart.x, kart.y);
  if (sx < -120 || sy < -120 || sx > cam.width + 120 || sy > cam.height + 120) return;
  const s = cam.scale;
  // Shadow.
  ctx.fillStyle = 'rgba(60,32,10,0.4)';
  ctx.beginPath(); ctx.ellipse(sx + 5 * s, sy + 8 * s, 34 * s, 21 * s, kart.angle, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(kart.angle);
  ctx.scale(s, s);
  const driftLean = kart.drifting ? kart.driftDir * 0.16 : 0;
  ctx.rotate(driftLean);
  // Wheels.
  ctx.fillStyle = '#17181c';
  for (const [wx, wy] of [[19, -21], [19, 21], [-19, -22], [-19, 22]]) {
    ctx.beginPath(); ctx.roundRect(wx - 10, wy - 6, 20, 12, 4); ctx.fill();
    ctx.fillStyle = '#3c3f47';
    ctx.beginPath(); ctx.arc(wx, wy, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17181c';
  }
  // Body: nose cone, side pods, cockpit, spoiler.
  ctx.fillStyle = kart.def.color;
  ctx.strokeStyle = kart.def.dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.lineTo(16, -15); ctx.lineTo(-8, -19); ctx.lineTo(-26, -17);
  ctx.lineTo(-26, 17); ctx.lineTo(-8, 19); ctx.lineTo(16, 15);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.def.dark;
  ctx.beginPath(); ctx.roundRect(-30, -24, 11, 48, 4); ctx.fill();      // spoiler
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(6, -6, 24, 12, 6); ctx.fill();        // nose stripe
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.ellipse(-6, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill(); // seat
  // Driver: suit shoulders + helmet with visor.
  ctx.fillStyle = kart.def.dark;
  ctx.beginPath(); ctx.ellipse(-8, 0, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.def.helmet;
  ctx.beginPath(); ctx.arc(-5, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#17324a';
  ctx.beginPath(); ctx.ellipse(1, 0, 5.5, 8, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  // Racing number on the nose.
  ctx.fillStyle = '#17181c';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.position), 17, 0.5);
  ctx.restore();

  // Shield bubble.
  if (kart.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(90,190,255,0.95)';
    ctx.fillStyle = 'rgba(90,190,255,0.18)';
    ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.arc(sx, sy, 46 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.arc(sx, sy, 38 * s, Math.PI * 1.05, Math.PI * 1.5); ctx.stroke();
  }
  // Name plate + player marker.
  ctx.font = `800 ${16 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = kart.isPlayer ? '▼ YOU' : kart.def.name;
  const w = ctx.measureText(label).width + 16 * s;
  ctx.fillStyle = kart.isPlayer ? '#ffcf3f' : 'rgba(20,18,24,0.72)';
  ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 58 * s, w, 23 * s, 7 * s); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#17181c' : '#ffffff';
  ctx.fillText(label, sx, sy - 46 * s + Math.sin(time * 5 + kart.x) * (kart.isPlayer ? 1.6 * s : 0));
}

export function drawWorld(ctx, race, cam) {
  drawDesert(ctx, cam);
  drawMesas(ctx, cam);
  drawTrack(ctx, cam);
  drawScenery(ctx, cam);
  for (const slick of race.slicks) {
    const [sx, sy] = toScreen(cam, slick.x, slick.y);
    drawItemIcon(ctx, sx, sy, 74 * cam.scale, 'slick');
  }
  for (const box of race.boxes) drawItemBox(ctx, cam, box, race.time);
  for (const shell of race.shells) drawShell(ctx, cam, shell);
  // Karts sorted by y so overlaps read correctly.
  for (const kart of [...race.karts].sort((a, b) => a.y - b.y)) drawKart(ctx, cam, kart, race.time);
  for (const p of race.particles) {
    const [sx, sy] = toScreen(cam, p.x, p.y);
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.confetti) {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.age * 6 + p.x);
      ctx.fillRect(-p.size * cam.scale / 2, -p.size * cam.scale / 4, p.size * cam.scale, p.size * cam.scale / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(sx, sy, p.size * cam.scale * (0.6 + alpha * 0.5), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
