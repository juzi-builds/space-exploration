// render.js — planets, stars and surfaces that read as places in one frame.
// A parallax starfield, banded giants, ringed worlds, a ship silhouette you
// know at a glance, and markers that always answer "where next?".

import { WORLD, SURVEY } from './config.js';
import { mulberry32, range } from './random.js';
import { pingRadius } from './scanner.js';
import { drawParticles } from './particles.js';
import { contractTarget } from './contracts.js';
import { chartSegments } from './constellations.js';

export function createCamera() { return { x: 0, y: 0 }; }

export function updateCamera(cam, ship, viewW, viewH, dt) {
  const lookX = ship.x + ship.vx * 0.55 - viewW / 2;
  const lookY = ship.y + ship.vy * 0.55 - viewH / 2;
  const k = Math.min(1, dt * 4.5);
  cam.x += (lookX - cam.x) * k;
  cam.y += (lookY - cam.y) * k;
  cam.x = Math.max(-80, Math.min(WORLD.width - viewW + 80, cam.x));
  cam.y = Math.max(-80, Math.min(WORLD.height - viewH + 80, cam.y));
  // The ship itself never leaves the safe frame, whatever the lookahead wants.
  cam.x = Math.max(ship.x - viewW + 150, Math.min(ship.x - 150, cam.x));
  cam.y = Math.max(ship.y - viewH + 100, Math.min(ship.y - 120, cam.y));
}

export function buildStarfield(seed) {
  const rng = mulberry32(seed * 31 + 7);
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const stars = [];
    const n = [220, 160, 90][layer];
    for (let i = 0; i < n; i++) {
      stars.push({ x: rng() * 1600, y: rng() * 1200, r: range(rng, 0.6, 1.9), tw: rng() * 6.28, warm: rng() < 0.3 });
    }
    layers.push({ stars, depth: [0.12, 0.3, 0.55][layer] });
  }
  return layers;
}

function drawStarfield(ctx, layers, cam, w, h, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.72, h * 0.2, 60, w * 0.72, h * 0.2, 900);
  glow.addColorStop(0, 'rgba(64, 84, 170, 0.42)');
  glow.addColorStop(1, 'rgba(64, 84, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const glow2 = ctx.createRadialGradient(w * 0.12, h * 0.85, 40, w * 0.12, h * 0.85, 700);
  glow2.addColorStop(0, 'rgba(24, 120, 110, 0.30)');
  glow2.addColorStop(1, 'rgba(24, 120, 110, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, w, h);
  // A surveyor's dot-grid, whisper-faint: the chart beneath the stars.
  ctx.fillStyle = 'rgba(126,240,212,0.05)';
  const gx0 = (-cam.x * 0.5) % 90, gy0 = (-cam.y * 0.5) % 90;
  for (let gx = gx0; gx < w; gx += 90) for (let gy = gy0; gy < h; gy += 90) ctx.fillRect(gx, gy, 1.6, 1.6);
  const glow3 = ctx.createRadialGradient(w * 0.45, h * 0.55, 30, w * 0.45, h * 0.55, 520);
  glow3.addColorStop(0, 'rgba(140, 70, 160, 0.16)');
  glow3.addColorStop(1, 'rgba(140, 70, 160, 0)');
  ctx.fillStyle = glow3;
  ctx.fillRect(0, 0, w, h);
  for (const layer of layers) {
    for (const s of layer.stars) {
      const x = ((s.x - cam.x * layer.depth) % 1600 + 1600) % 1600;
      const y = ((s.y - cam.y * layer.depth) % 1200 + 1200) % 1200;
      if (x > w + 4 || y > h + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
      ctx.fillStyle = s.warm ? 'rgba(255, 226, 178,' + tw + ')' : 'rgba(210, 232, 255,' + tw + ')';
      ctx.beginPath();
      ctx.arc(x, y, s.r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      // The brightest stars flare: a four-point sparkle, the way eyes see them.
      if (s.r > 1.55) {
        const fl = s.r * 4.2 * (0.7 + 0.3 * Math.sin(time * 2.1 + s.tw * 2));
        ctx.strokeStyle = s.warm ? 'rgba(255,226,178,' + (tw * 0.55) + ')' : 'rgba(210,232,255,' + (tw * 0.55) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - fl, y); ctx.lineTo(x + fl, y);
        ctx.moveTo(x, y - fl); ctx.lineTo(x, y + fl);
        ctx.stroke();
      }
    }
  }
}

function drawNebula(ctx, neb, cam, time) {
  const x = neb.x - cam.x, y = neb.y - cam.y;
  const pulse = 1 + Math.sin(time * 0.4 + neb.phase) * 0.05;
  const g = ctx.createRadialGradient(x, y, 10, x, y, neb.radius * pulse);
  g.addColorStop(0, 'hsla(' + neb.hue + ', 85%, 60%, 0.26)');
  g.addColorStop(0.55, 'hsla(' + ((neb.hue + 40) % 360) + ', 80%, 48%, 0.14)');
  g.addColorStop(1, 'hsla(' + neb.hue + ', 80%, 45%, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, neb.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  // A brighter heart, offset, so the cloud has weather in it.
  const hx = x + Math.cos(neb.phase) * neb.radius * 0.3, hy = y + Math.sin(neb.phase) * neb.radius * 0.3;
  const hg = ctx.createRadialGradient(hx, hy, 4, hx, hy, neb.radius * 0.45 * pulse);
  hg.addColorStop(0, 'hsla(' + ((neb.hue + 70) % 360) + ', 90%, 68%, 0.16)');
  hg.addColorStop(1, 'hsla(' + neb.hue + ', 85%, 55%, 0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(hx, hy, neb.radius * 0.45 * pulse, 0, Math.PI * 2);
  ctx.fill();
}

// The chart, drawn: gold lines join the worlds of each completed
// constellation, a dashed teal thread joins the one still being drawn, and
// every charted world carries a small ringed star-node. Your route becomes
// a figure in the sky — and the next star is always a decision.
function drawChartLines(ctx, state, cam, time) {
  if (!state.chart || state.chart.order.length < 2) return;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  for (const seg of chartSegments(state.chart)) {
    if (seg.stars.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = seg.complete ? 'rgba(255,205,120,0.9)' : 'rgba(126,240,212,0.65)';
    ctx.lineWidth = seg.complete ? 2.8 : 2;
    ctx.shadowColor = seg.complete ? 'rgba(255,196,107,0.8)' : 'rgba(126,240,212,0.7)';
    ctx.shadowBlur = 7;
    if (!seg.complete) ctx.setLineDash([7, 6]);
    ctx.beginPath();
    seg.stars.forEach((p, i) => {
      const x = p.x - cam.x, y = p.y - cam.y;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
    // Star-nodes at each charted world of the figure.
    for (const p of seg.stars) {
      const x = p.x - cam.x, y = p.y - cam.y;
      if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue;
      const tw = 0.75 + 0.25 * Math.sin(time * 2.4 + p.phase * 3);
      ctx.strokeStyle = seg.complete ? 'rgba(255,214,140,' + tw + ')' : 'rgba(126,240,212,' + tw + ')';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(x, y, p.radius + 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = seg.complete ? '#ffd68c' : '#7ef0d4';
      ctx.beginPath(); ctx.arc(x, y - p.radius - 9, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // A completed figure signs its name beside its first star.
    if (seg.complete && seg.name) {
      const p0 = seg.stars[0];
      const x = p0.x - cam.x, y = p0.y - cam.y;
      if (x > -80 && y > -80 && x < w + 80 && y < h + 80) {
        ctx.fillStyle = 'rgba(255,214,140,0.9)';
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦ ' + seg.name.toUpperCase(), x, y + p0.radius + 26);
      }
    }
  }
}

function drawPlanet(ctx, p, cam, time, isTarget) {
  const x = p.x - cam.x, y = p.y - cam.y, r = p.radius;
  if (x < -r * 3 || y < -r * 3 || x > ctx.canvas.width + r * 3 || y > ctx.canvas.height + r * 3) return;

  // Atmosphere glow: a wide halo plus a tight bright limb of air.
  const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 2.3);
  glow.addColorStop(0, 'hsla(' + p.hue + ', 88%, 66%, 0.36)');
  glow.addColorStop(0.55, 'hsla(' + p.hue + ', 85%, 60%, 0.14)');
  glow.addColorStop(1, 'hsla(' + p.hue + ', 85%, 65%, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'hsla(' + p.hue + ', 95%, 82%, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, Math.PI * 2); ctx.stroke();

  // Rings behind the world.
  if (p.rings) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'hsla(' + p.hue + ', 60%, 80%, 0.55)';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.5, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    ctx.restore();
  }

  // The world itself: lit from the sector's heart.
  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.15, x, y, r * 1.05);
  body.addColorStop(0, 'hsl(' + p.hue + ', 78%, 80%)');
  body.addColorStop(0.5, 'hsl(' + p.hue + ', 68%, 52%)');
  body.addColorStop(1, 'hsl(' + p.hue + ', 58%, 22%)');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  // Sun glint: one hot specular kiss where the light lands.
  const glint = ctx.createRadialGradient(x - r * 0.42, y - r * 0.44, 1, x - r * 0.42, y - r * 0.44, r * 0.34);
  glint.addColorStop(0, 'rgba(255,255,255,0.5)');
  glint.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glint;
  ctx.beginPath(); ctx.arc(x - r * 0.42, y - r * 0.44, r * 0.34, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (p.kind === 'gas') {
    for (let i = -3; i <= 3; i++) {
      ctx.fillStyle = 'hsla(' + ((p.hue + i * 14 + 360) % 360) + ', 60%, ' + (42 + Math.abs(i) * 4) + '%, 0.5)';
      ctx.fillRect(x - r, y + i * r * 0.26 - r * 0.09, r * 2, r * 0.17);
    }
    ctx.fillStyle = 'hsla(12, 85%, 60%, 0.75)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.18, r * 0.3, r * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = 'hsla(' + p.hue + ', 45%, 30%, 0.55)';
    for (let i = 0; i < 5; i++) {
      const a = p.phase + i * 1.7;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.45, y + Math.sin(a * 1.3) * r * 0.4, r * (0.2 + (i % 3) * 0.07), r * 0.13, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'hsla(0, 0%, 100%, 0.35)';
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.82, r * 0.5, r * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    // Each kind of world signs its surface differently.
    if (p.kind === 'ember') {
      ctx.strokeStyle = 'hsla(24, 100%, 62%, 0.85)';
      ctx.lineWidth = Math.max(1.4, r * 0.035);
      for (let i = 0; i < 4; i++) {
        const a = p.phase + i * 1.9;
        ctx.beginPath();
        let px = x + Math.cos(a) * r * 0.2, py = y + Math.sin(a) * r * 0.2;
        ctx.moveTo(px, py);
        for (let sIdx = 1; sIdx <= 3; sIdx++) {
          px += Math.cos(a + sIdx * 0.5) * r * 0.22;
          py += Math.sin(a + sIdx * 0.5) * r * 0.22;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    } else if (p.kind === 'frost') {
      ctx.fillStyle = 'hsla(0, 0%, 100%, 0.5)';
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.84, r * 0.46, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 3; i++) {
        const a = p.phase + i * 2.2 + time * 0.4;
        const gx = x + Math.cos(a) * r * 0.5, gy = y + Math.sin(a) * r * 0.42;
        ctx.fillRect(gx - 3, gy - 0.8, 6, 1.6);
        ctx.fillRect(gx - 0.8, gy - 3, 1.6, 6);
      }
    } else if (p.kind === 'crystal') {
      for (let i = 0; i < 4; i++) {
        const a = p.phase + i * 1.6;
        const gx = x + Math.cos(a) * r * 0.48, gy = y + Math.sin(a * 1.2) * r * 0.4;
        const tw = 0.45 + 0.4 * Math.sin(time * 2.2 + i * 1.7);
        ctx.fillStyle = 'hsla(' + ((p.hue + 40) % 360) + ', 95%, 82%, ' + tw + ')';
        ctx.beginPath();
        ctx.moveTo(gx, gy - r * 0.12); ctx.lineTo(gx + r * 0.06, gy); ctx.lineTo(gx, gy + r * 0.12); ctx.lineTo(gx - r * 0.06, gy);
        ctx.closePath(); ctx.fill();
      }
    } else if (p.kind === 'ocean') {
      ctx.fillStyle = 'hsla(0, 0%, 100%, 0.20)';
      ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.34, r * 0.42, r * 0.2, -0.5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'desert') {
      ctx.strokeStyle = 'hsla(' + p.hue + ', 55%, 66%, 0.5)';
      ctx.lineWidth = Math.max(1.2, r * 0.03);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(x, y + (i - 1) * r * 0.34, r * (0.55 + i * 0.12), r * 0.16, 0.15, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    } else if (p.kind === 'lush') {
      ctx.fillStyle = 'hsla(125, 48%, 38%, 0.5)';
      for (let i = 0; i < 3; i++) {
        const a = p.phase + i * 2.4;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * r * 0.42, y + Math.sin(a * 1.4) * r * 0.38, r * 0.26, r * 0.15, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // A freshly charted world flashes as its data comes home.
  if (p.flashAt !== undefined) {
    const fa = 1 - (time - p.flashAt) / 1.1;
    if (fa > 0) {
      ctx.fillStyle = 'hsla(' + p.hue + ', 95%, 80%, ' + (fa * 0.35) + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0.55, 'rgba(0,0,10,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // Night-side lights: inhabited worlds glow where the sun has left.
  if (p.kind === 'lush' || p.kind === 'desert' || p.kind === 'ocean') {
    ctx.fillStyle = 'rgba(255,214,140,0.85)';
    for (let i = 0; i < 9; i++) {
      const a = p.phase * 2 + i * 0.83;
      const lx = x + Math.cos(a) * r * (0.35 + (i % 3) * 0.18) + r * 0.3;
      const ly = y + Math.sin(a * 1.4) * r * 0.45 + r * 0.22;
      if (Math.hypot(lx - x, ly - y) > r * 0.92) continue;
      ctx.beginPath(); ctx.arc(lx, ly, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // Rim light on the sunward limb, so the sphere reads at a glance.
  ctx.strokeStyle = 'hsla(' + p.hue + ', 92%, 86%, 0.6)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, r - 1, Math.PI * 0.85, Math.PI * 1.75); ctx.stroke();

  if (p.rings) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'hsla(' + p.hue + ', 65%, 84%, 0.85)';
    ctx.lineWidth = r * 0.16;
    ctx.shadowColor = 'hsla(' + p.hue + ', 80%, 75%, 0.7)';
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.5, 0, Math.PI * -0.05, Math.PI * 0.95); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'hsla(' + ((p.hue + 30) % 360) + ', 70%, 88%, 0.55)';
    ctx.lineWidth = r * 0.06;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.98, r * 0.57, 0, Math.PI * -0.05, Math.PI * 0.95); ctx.stroke();
    ctx.restore();
  }

  // Moons.
  for (let i = 0; i < p.moons; i++) {
    const a = time * (0.25 + i * 0.09) + p.phase + i * 2.1;
    const mx = x + Math.cos(a) * r * (1.7 + i * 0.35);
    const my = y + Math.sin(a) * r * (1.7 + i * 0.35) * 0.72;
    ctx.fillStyle = 'hsl(' + p.hue + ', 25%, 78%)';
    ctx.beginPath(); ctx.arc(mx, my, 3.5 + i, 0, Math.PI * 2); ctx.fill();
  }

  // A dashed survey orbit with tick marks, turning slowly: charted space
  // wears its instruments.
  if (p.known || p.charted) {
    const orbitR = r * 1.42;
    ctx.save();
    ctx.strokeStyle = p.charted ? 'rgba(126,240,212,0.4)' : 'rgba(160,200,235,0.3)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = -time * 6;
    ctx.beginPath(); ctx.arc(x, y, orbitR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time * 0.05;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (orbitR - 4), y + Math.sin(a) * (orbitR - 4));
      ctx.lineTo(x + Math.cos(a) * (orbitR + 4), y + Math.sin(a) * (orbitR + 4));
      ctx.stroke();
    }
    ctx.restore();
    // Holo data chip: kind and promise, on a leader line off the limb.
    const tag = p.charted ? 'CHARTED ✓' : p.hint === 'rich' ? 'RICH ◆' : p.hint === 'danger' ? 'DANGER ⚠' : p.hint === 'poor' ? 'POOR ·' : 'SURVEY ○';
    const chip = p.kind.toUpperCase() + ' · ' + tag;
    ctx.font = '700 10px "Segoe UI", sans-serif';
    const tw2 = ctx.measureText(chip).width + 14;
    const cxp = x + r * 0.78, cyp = y - r * 0.86;
    ctx.strokeStyle = 'rgba(126,240,212,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + r * 0.6, y - r * 0.62); ctx.lineTo(cxp, cyp); ctx.lineTo(cxp + 10, cyp); ctx.stroke();
    ctx.fillStyle = 'rgba(6,20,38,0.82)';
    ctx.strokeStyle = p.charted ? 'rgba(126,240,212,0.7)' : 'rgba(255,196,107,0.65)';
    ctx.beginPath(); ctx.roundRect(cxp + 10, cyp - 9, tw2, 18, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.charted ? '#7ef0d4' : '#ffd68c';
    ctx.textAlign = 'left';
    ctx.fillText(chip, cxp + 17, cyp + 3.5);
  }

  // Labels: a world you know introduces itself.
  ctx.textAlign = 'center';
  if (p.charted) {
    ctx.fillStyle = 'rgba(126,240,212,0.95)';
    ctx.font = '700 13px "Segoe UI", sans-serif';
    ctx.fillText('✓ ' + p.name, x, y - r - 14);
  } else if (p.known) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 14px "Segoe UI", sans-serif';
    ctx.fillText(p.name, x, y - r - 14);
    if (p.hint === 'rich') { ctx.fillStyle = '#ffc46b'; ctx.font = '700 11px "Segoe UI", sans-serif'; ctx.fillText('◆ RICH', x, y - r - 30); }
    if (p.hint === 'danger') { ctx.fillStyle = '#ff8fa3'; ctx.font = '700 11px "Segoe UI", sans-serif'; ctx.fillText('⚠ DANGEROUS', x, y - r - 30); }
    if (p.hint === 'poor') { ctx.fillStyle = '#9db8cc'; ctx.font = '700 11px "Segoe UI", sans-serif'; ctx.fillText('· POOR', x, y - r - 30); }
  } else {
    ctx.fillStyle = 'rgba(220,238,255,0.85)';
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText('?', x, y - r - 12);
  }
  if (isTarget) {
    ctx.strokeStyle = 'rgba(255,196,107,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(x, y, r + 26, time * 0.6, time * 0.6 + Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStation(ctx, s, cam, time) {
  const x = s.x - cam.x, y = s.y - cam.y;
  if (x < -160 || y < -160 || x > ctx.canvas.width + 160 || y > ctx.canvas.height + 160) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.12 + s.phase);
  ctx.strokeStyle = 'rgba(126,240,212,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
    ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
    ctx.stroke();
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath(); ctx.arc(Math.cos(a) * 30, Math.sin(a) * 30, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(126,240,212,0.25)';
  ctx.beginPath(); ctx.arc(x, y, 52 + Math.sin(time * 2) * 3, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ef0d4';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText(s.name, x, y - 46);
}

function drawAnomaly(ctx, a, cam, time) {
  if (!a.known || a.resolved) return;
  const x = a.x - cam.x, y = a.y - cam.y;
  if (x < -80 || y < -80 || x > ctx.canvas.width + 80 || y > ctx.canvas.height + 80) return;
  const pulse = 1 + Math.sin(time * 3 + a.phase) * 0.18;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.8 + a.phase);
  ctx.strokeStyle = 'rgba(255,143,163,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -16 * pulse); ctx.lineTo(12 * pulse, 0); ctx.lineTo(0, 16 * pulse); ctx.lineTo(-12 * pulse, 0);
  ctx.closePath(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ff8fa3';
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ANOMALY', x, y - 26);
}

function drawBeacon(ctx, beacon, cam, time, unlocked, goal) {
  const x = beacon.x - cam.x, y = beacon.y - cam.y;
  if (x < -300 || y < -300 || x > ctx.canvas.width + 300 || y > ctx.canvas.height + 300) return;
  const beam = ctx.createLinearGradient(x, y - 260, x, y + 60);
  beam.addColorStop(0, 'rgba(255,196,107,0)');
  beam.addColorStop(1, 'rgba(255,196,107,0.5)');
  ctx.fillStyle = beam;
  ctx.fillRect(x - 7, y - 260, 14, 320);
  const halo = ctx.createRadialGradient(x, y, 4, x, y, 190);
  halo.addColorStop(0, 'rgba(255,214,140,0.4)');
  halo.addColorStop(0.4, 'rgba(255,196,107,0.14)');
  halo.addColorStop(1, 'rgba(255,196,107,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, 190, 0, Math.PI * 2); ctx.fill();
  // Slow rays, turning like a lighthouse that dreams.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = 'rgba(255,214,140,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 86);
    ctx.stroke();
  }
  ctx.restore();
  const pulse = 1 + Math.sin(time * 2.4) * 0.12;
  // The beacon calls in widening rings, so home is visible across the rim.
  for (let i = 0; i < 2; i++) {
    const rr = 34 + ((time * 46 + i * 55) % 110);
    ctx.strokeStyle = 'rgba(255,196,107,' + (0.5 * (1 - (rr - 34) / 110)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = unlocked ? '#ffc46b' : 'rgba(255,196,107,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 30 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc46b';
  ctx.font = '800 14px "Segoe UI", sans-serif';
  ctx.fillText('HEART BEACON', x, y - 48);
  ctx.font = '600 11px "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.fillText(unlocked ? 'IT ANSWERS — COME HOME' : 'CHART ' + goal + ' WORLDS TO WAKE IT', x, y - 32);
}

function drawAsteroids(ctx, sector, cam) {
  for (const field of sector.fields) {
    for (const rock of field.rocks) {
      const x = rock.x - cam.x, y = rock.y - cam.y;
      if (x < -60 || y < -60 || x > ctx.canvas.width + 60 || y > ctx.canvas.height + 60) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.rot);
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = rock.r * (0.7 + 0.3 * Math.abs(Math.sin(rock.seed + i * 2.3)));
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      const body = ctx.createRadialGradient(-rock.r * 0.35, -rock.r * 0.35, rock.r * 0.2, 0, 0, rock.r * 1.1);
      body.addColorStop(0, '#9aa5b1');
      body.addColorStop(0.6, '#6e7885');
      body.addColorStop(1, '#454e59');
      ctx.fillStyle = body;
      ctx.strokeStyle = 'rgba(210,222,236,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Craters and a lit facet, so a rock reads as a rock.
      ctx.fillStyle = 'rgba(30,36,44,0.5)';
      ctx.beginPath(); ctx.arc(rock.r * 0.25, rock.r * 0.1, rock.r * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-rock.r * 0.3, rock.r * 0.32, rock.r * 0.14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(230,240,250,0.35)';
      ctx.beginPath();
      ctx.moveTo(pts[5][0], pts[5][1]);
      ctx.lineTo(0, 0);
      ctx.lineTo(pts[6][0], pts[6][1]);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawShip(ctx, ship, cam, time) {
  const x = ship.x - cam.x, y = ship.y - cam.y;

  // Velocity vector: the drift, made visible.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 30) {
    ctx.strokeStyle = 'rgba(126,240,212,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ship.vx * 0.55, y + ship.vy * 0.55);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Engine glow: thrust you can see before the flame even draws.
  if (ship.thrusting) {
    const eg = ctx.createRadialGradient(x, y, 4, x, y, 42);
    eg.addColorStop(0, ship.boosting ? 'rgba(150,240,255,0.4)' : 'rgba(255,205,120,0.35)');
    eg.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill();
  }

  // Holo survey ring: two counter-turning arcs and corner brackets, the
  // ship's own instrument halo.
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(126,240,212,0.5)';
  ctx.lineWidth = 1.6;
  for (const [off, dir] of [[0, 1], [Math.PI, -1]]) {
    ctx.beginPath();
    ctx.arc(0, 0, 34, time * 1.1 * dir + off, time * 1.1 * dir + off + 1.5);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,196,107,0.55)';
  const B = 40, L = 10;
  for (const [sx2, sy2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(sx2 * B - sx2 * L, sy2 * B);
    ctx.lineTo(sx2 * B, sy2 * B);
    ctx.lineTo(sx2 * B, sy2 * B - sy2 * L);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  ctx.scale(1.55, 1.55);
  if (ship.thrusting) {
    const flame = 16 + Math.sin(time * 40) * 4 + (ship.boosting ? 12 : 0);
    const fg = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    fg.addColorStop(0, ship.boosting ? 'rgba(150,240,255,0.95)' : 'rgba(255,220,150,0.95)');
    fg.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-11, -5); ctx.lineTo(-12 - flame, 0); ctx.lineTo(-11, 5);
    ctx.closePath(); ctx.fill();
    // White-hot core inside the flame.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(-11, -2.2); ctx.lineTo(-12 - flame * 0.55, 0); ctx.lineTo(-11, 2.2);
    ctx.closePath(); ctx.fill();
  }
  // Hull: a survey ship with swept wings and a glass cockpit.
  const hull = ctx.createLinearGradient(0, -17, 0, 17);
  hull.addColorStop(0, '#f4f9ff');
  hull.addColorStop(0.5, '#d7e5f2');
  hull.addColorStop(1, '#9fb4c9');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(4, -6); ctx.lineTo(-8, -17); ctx.lineTo(-13, -6); ctx.lineTo(-13, 6); ctx.lineTo(-8, 17); ctx.lineTo(4, 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,34,52,0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // Gold survey stripe along the spine.
  ctx.fillStyle = '#ffc46b';
  ctx.beginPath();
  ctx.moveTo(19, 0); ctx.lineTo(2, -2.2); ctx.lineTo(-12, -2.2); ctx.lineTo(-12, 2.2); ctx.lineTo(2, 2.2);
  ctx.closePath(); ctx.fill();
  // Glass cockpit with a sunlit crown.
  const glass = ctx.createRadialGradient(9, -1.5, 0.5, 7, 0, 7);
  glass.addColorStop(0, '#eafffa');
  glass.addColorStop(0.5, '#7ef0d4');
  glass.addColorStop(1, '#2a9d84');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(7, 0, 6.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffc46b';
  ctx.fillRect(-13, -2.5, 5, 5);
  // Wing-tip nav lights, blinking in turn.
  const blink = Math.sin(time * 4) > 0;
  ctx.fillStyle = blink ? '#ff8fa3' : 'rgba(255,143,163,0.35)';
  ctx.beginPath(); ctx.arc(-8, -17, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? 'rgba(126,240,212,0.35)' : '#7ef0d4';
  ctx.beginPath(); ctx.arc(-8, 17, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (ship.upgrades.shield > 0) {
    ctx.strokeStyle = 'rgba(126,240,212,' + (0.35 + 0.15 * Math.sin(time * 3)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 31, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawEdgeMarker(ctx, cam, ship, target, label, color, w, h) {
  const sx = target.x - cam.x, sy = target.y - cam.y;
  if (sx > 30 && sx < w - 30 && sy > 70 && sy < h - 30) return;
  const cx = w / 2, cy = h / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  const ex = Math.max(36, Math.min(w - 36, cx + Math.cos(a) * (w / 2 - 40)));
  const ey = Math.max(76, Math.min(h - 36, cy + Math.sin(a) * (h / 2 - 40)));
  const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = color;
  ctx.font = '700 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label + ' · ' + dist, ex, ey + 22);
}

function drawComet(ctx, comet, cam, time) {
  const x = comet.x - cam.x, y = comet.y - cam.y;
  const sp = Math.hypot(comet.vx, comet.vy) || 1;
  const tx = comet.x - (comet.vx / sp) * 190 - cam.x, ty = comet.y - (comet.vy / sp) * 190 - cam.y;
  const tail = ctx.createLinearGradient(x, y, tx, ty);
  tail.addColorStop(0, 'rgba(191,233,255,0.85)');
  tail.addColorStop(1, 'rgba(191,233,255,0)');
  ctx.strokeStyle = tail;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.lineWidth = 2;
  for (const off of [-14, 14]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx + off * (-comet.vy / sp), ty + off * (comet.vx / sp));
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 26);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.4, 'rgba(191,233,255,0.55)');
  glow.addColorStop(1, 'rgba(191,233,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  if (comet.progress > 0) {
    ctx.strokeStyle = 'rgba(255,196,107,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + comet.progress * Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#bfe9ff';
  ctx.font = '800 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COMET — SURVEY IT', x, y - 34);
}

export function drawScene(ctx, state, w, h) {
  const { sector, ship, time, scanner, survey, particles, stars, weather, marker, inRadiation } = state;
  // Impacts shake the glass for a heartbeat; everything else stays put.
  const sh = state.shake || 0;
  const cam = sh > 0.2
    ? { x: state.cam.x + (Math.random() - 0.5) * sh, y: state.cam.y + (Math.random() - 0.5) * sh }
    : state.cam;
  drawStarfield(ctx, stars, cam, w, h, time);
  for (const neb of sector.nebulae) drawNebula(ctx, neb, cam, time);
  drawChartLines(ctx, state, cam, time);

  // Sector boundary.
  ctx.strokeStyle = 'rgba(126,240,212,0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(-cam.x, -cam.y, WORLD.width, WORLD.height);
  ctx.setLineDash([]);

  // Course marker.
  if (marker) {
    const mx = marker.x - cam.x, my = marker.y - cam.y;
    ctx.strokeStyle = 'rgba(255,196,107,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(mx, my, 9 + Math.sin(time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffc46b';
    ctx.font = '700 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(Math.round(Math.hypot(marker.x - ship.x, marker.y - ship.y)) + '', mx, my - 16);
  }

  drawAsteroids(ctx, sector, cam);
  for (const s of sector.stations) if (s.known) drawStation(ctx, s, cam, time);
  for (const a of sector.anomalies) drawAnomaly(ctx, a, cam, time);
  const charted = sector.planets.filter((p) => p.charted).length;
  drawBeacon(ctx, sector.beacon, cam, time, charted >= state.goal, state.goal);
  for (const p of sector.planets) drawPlanet(ctx, p, cam, time, survey.target === p);

  // Survey ring filling around its world, with a beam that answers.
  if (survey.target) {
    const p = survey.target;
    const x = p.x - cam.x, y = p.y - cam.y;
    const sx = ship.x - cam.x, sy = ship.y - cam.y;
    // The survey beam: ship to world, brightening as the chart fills.
    const beam = ctx.createLinearGradient(sx, sy, x, y);
    beam.addColorStop(0, 'rgba(126,240,212,0.05)');
    beam.addColorStop(1, survey.stalled ? 'rgba(255,143,163,0.55)' : 'rgba(126,240,212,' + (0.35 + survey.progress * 0.4) + ')');
    ctx.strokeStyle = beam;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x, y); ctx.stroke();
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(126,240,212,0.10)';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x, y); ctx.stroke();
    // A sweep of light crosses the surface as the survey reads it.
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, p.radius, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(126,240,212,0.16)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, p.radius, -Math.PI / 2, -Math.PI / 2 + survey.progress * Math.PI * 2);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // Ticked instrument ring under the progress arc.
    ctx.strokeStyle = 'rgba(160,210,240,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const long = i % 9 === 0;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (p.radius + 33), y + Math.sin(a) * (p.radius + 33));
      ctx.lineTo(x + Math.cos(a) * (p.radius + (long ? 47 : 42)), y + Math.sin(a) * (p.radius + (long ? 47 : 42)));
      ctx.stroke();
    }
    ctx.strokeStyle = survey.stalled ? 'rgba(255,143,163,0.9)' : survey.aligned ? 'rgba(255,196,107,0.98)' : 'rgba(126,240,212,0.95)';
    ctx.lineWidth = 5;
    ctx.shadowColor = survey.aligned ? 'rgba(255,196,107,0.8)' : 'rgba(126,240,212,0.7)';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(x, y, p.radius + 40, -Math.PI / 2, -Math.PI / 2 + survey.progress * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // The number the whole ring is about.
    ctx.fillStyle = survey.aligned && !survey.stalled ? '#ffc46b' : '#eafffa';
    ctx.font = '800 17px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(Math.floor(survey.progress * 100) + '%', x, y + p.radius + 74);
    // The perfect line: a gold arc travelling the ring on its own radius,
    // brighter than the progress ring so the eye can chase it. Hold your
    // ship on it and the survey runs hot.
    const sweetR = p.radius + 58;
    ctx.strokeStyle = survey.aligned && !survey.stalled
      ? 'rgba(255,196,107,' + (0.85 + Math.sin(time * 6) * 0.15) + ')'
      : 'rgba(255,196,107,0.6)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(x, y, sweetR, survey.sweetAngle - SURVEY.sweetArc, survey.sweetAngle + SURVEY.sweetArc);
    ctx.stroke();
    // Your position on the ring, as a bold tick.
    const shipAngle = Math.atan2(ship.y - p.y, ship.x - p.x);
    ctx.strokeStyle = survey.aligned && !survey.stalled ? '#ffc46b' : '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(shipAngle) * (sweetR - 12), y + Math.sin(shipAngle) * (sweetR - 12));
    ctx.lineTo(x + Math.cos(shipAngle) * (sweetR + 12), y + Math.sin(shipAngle) * (sweetR + 12));
    ctx.stroke();
    ctx.fillStyle = survey.aligned && !survey.stalled ? '#ffc46b' : '#ffffff';
    ctx.font = '800 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(survey.stalled ? 'TOO FAST — SLOW DOWN' : survey.aligned ? 'PERFECT LINE — HOLD IT' : 'SURVEYING ' + p.name.toUpperCase() + '…', x, y + p.radius + 92);
    if (survey.aligned && !survey.stalled && survey.totalTime > 0.4) {
      const onPace = survey.alignTime / survey.totalTime >= SURVEY.perfectRatio;
      ctx.fillStyle = onPace ? '#ffc46b' : 'rgba(255,255,255,0.75)';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillText(onPace ? 'PERFECT PACE — BONUS ARMED' : 'ON THE LINE — KEEP HOLDING', x, y + p.radius + 110);
    }
  }

  // Scan ping: a main ring and its echo, rolling out together.
  const pr = pingRadius(scanner, ship);
  if (pr !== null) {
    const fade = 1 - pr / (780 + ship.upgrades.scanner * 260);
    ctx.strokeStyle = 'rgba(126,240,212,' + (0.75 * fade) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(scanner.pingX - cam.x, scanner.pingY - cam.y, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126,240,212,' + (0.4 * fade) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(scanner.pingX - cam.x, scanner.pingY - cam.y, pr * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126,240,212,' + (0.22 * fade) + ')';
    ctx.beginPath();
    ctx.arc(scanner.pingX - cam.x, scanner.pingY - cam.y, pr * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    // Blips flare where the wavefront has just answered.
    for (const p of sector.planets) {
      if (!p.known) continue;
      const d = Math.hypot(p.x - scanner.pingX, p.y - scanner.pingY);
      if (d > pr || d < pr - 130) continue;
      const bx = p.x - cam.x, by = p.y - cam.y;
      const flare = 1 - (pr - d) / 130;
      ctx.strokeStyle = (p.hint === 'rich' ? 'rgba(255,196,107,' : 'rgba(126,240,212,') + (0.85 * flare) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, by, p.radius + 16 + (1 - flare) * 22, 0, Math.PI * 2); ctx.stroke();
    }
  }

  if (state.comet && state.comet.active) drawComet(ctx, state.comet, cam, time);

  drawParticles(ctx, particles, cam);
  drawShip(ctx, ship, cam, time);

  // Edge markers: where next, always answered.
  const nextWorld = sector.planets.filter((p) => p.known && !p.charted)
    .sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y))[0];
  if (nextWorld) drawEdgeMarker(ctx, cam, ship, nextWorld, nextWorld.name, '#ffc46b', w, h);
  const station = sector.stations.filter((s) => s.known)
    .sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y))[0];
  if (station && ship.fuel < ship.fuelMax * 0.45) drawEdgeMarker(ctx, cam, ship, station, station.name, '#7ef0d4', w, h);
  const cTarget = contractTarget(state.contract, state);
  if (cTarget) drawEdgeMarker(ctx, cam, ship, cTarget, cTarget.label, '#ffb3d9', w, h);
  if (sector.beacon.known || charted >= state.goal) drawEdgeMarker(ctx, cam, ship, sector.beacon, 'HEART BEACON', '#ffc46b', w, h);
  if (state.comet && state.comet.active) drawEdgeMarker(ctx, cam, ship, state.comet, 'COMET', '#bfe9ff', w, h);

  if (weather.stormLeft > 0) {
    ctx.fillStyle = 'rgba(255,170,80,0.07)';
    ctx.fillRect(0, 0, w, h);
    // Charged wind made visible: streaks racing along the push.
    ctx.strokeStyle = 'rgba(255,196,107,0.35)';
    ctx.lineWidth = 2;
    const pa = weather.pushAngle || 0;
    for (let i = 0; i < 36; i++) {
      const speed = 240 + (i % 5) * 60;
      const sx = ((i * 173 + time * speed) % (w + 120)) - 60;
      const sy = (i * 97 + Math.sin(i * 7.3) * 30) % h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - Math.cos(pa) * 30, sy - Math.sin(pa) * 30);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,200,120,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      const sx = ((i * 173 + time * 700 * Math.cos(weather.pushAngle)) % (w + 120) + w + 120) % (w + 120) - 60;
      const sy = ((i * 97 + time * 700 * Math.sin(weather.pushAngle)) % (h + 120) + h + 120) % (h + 120) - 60;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - Math.cos(weather.pushAngle) * 34, sy - Math.sin(weather.pushAngle) * 34);
      ctx.stroke();
    }
  }
  if (inRadiation) {
    ctx.fillStyle = 'rgba(255,80,140,0.06)';
    ctx.fillRect(0, 0, w, h);
  }
}
