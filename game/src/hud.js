// hud.js — the glass cockpit: resource figures that never leave the screen,
// the ship's log of what was found, the objective line, and the minimap.

import { WORLD } from './config.js';
import { contractTarget } from './contracts.js';

export function grabHud() {
  const el = (id) => document.getElementById(id);
  return {
    fuelFill: el('fuel-fill'), fuelNum: el('fuel-num'), fuelBox: el('res-fuel'),
    hullFill: el('hull-fill'), hullNum: el('hull-num'), hullBox: el('res-hull'),
    dataNum: el('data-num'), salvageNum: el('salvage-num'), isotopeNum: el('isotope-num'),
    chartedNum: el('charted-num'), clockNum: el('clock-num'),
    objective: el('objective-text'), log: el('log-entries'),
    prompt: el('prompt'),
    toast: el('toast'), toastKicker: el('toast-kicker'), toastTitle: el('toast-title'), toastBody: el('toast-body'),
    scanBtn: el('btn-scan'),
    status: el('status'),
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function updateHud(hud, game) {
  const { ship } = game;
  hud.fuelFill.style.width = (ship.fuel / ship.fuelMax * 100) + '%';
  hud.fuelNum.textContent = Math.round(ship.fuel) + '';
  hud.fuelBox.classList.toggle('low', ship.fuel < ship.fuelMax * 0.25);
  hud.hullFill.style.width = (ship.hull / ship.hullMax * 100) + '%';
  hud.hullNum.textContent = Math.round(ship.hull) + '';
  hud.hullBox.classList.toggle('low', ship.hull < 30);
  hud.dataNum.textContent = game.data + '';
  hud.salvageNum.textContent = game.salvage + '';
  hud.isotopeNum.textContent = game.isotopes + '';
  hud.chartedNum.textContent = game.charted + '/' + game.goal;
  hud.clockNum.textContent = formatClock(game.timeLeft);
  hud.clockNum.parentElement.classList.toggle('low', game.timeLeft < 60);
  hud.scanBtn.classList.toggle('cooling', game.scanner.cooldown > 0);
}

export function setObjective(hud, text) { hud.objective.textContent = text; }

export function logEntry(hud, html, kind, clockText) {
  const div = document.createElement('div');
  div.className = 'log-entry' + (kind ? ' ' + kind : '');
  div.innerHTML = '<span class="when">' + clockText + '</span>' + html;
  hud.log.prepend(div);
  while (hud.log.children.length > 14) hud.log.removeChild(hud.log.lastChild);
}

export function showPrompt(hud, html) {
  if (!html) { hud.prompt.style.display = 'none'; return; }
  hud.prompt.innerHTML = html;
  hud.prompt.style.display = 'block';
}

let toastTimer = null;
export function showToast(hud, kicker, title, body, holdMs) {
  hud.toastKicker.textContent = kicker;
  hud.toastTitle.textContent = title;
  hud.toastBody.textContent = body;
  hud.toast.classList.add('show');
  hud.status.textContent = title + '. ' + body;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hud.toast.classList.remove('show'), holdMs || 5200);
}

export function drawMinimap(ctx, game) {
  const { sector, ship } = game;
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const sx = w / WORLD.width, sy = h / WORLD.height;
  ctx.fillStyle = 'rgba(4,10,24,0.9)';
  ctx.fillRect(0, 0, w, h);
  // Chart grid + a radar sweep turning from the ship.
  ctx.strokeStyle = 'rgba(126,240,212,0.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath(); ctx.moveTo((w / 6) * i, 0); ctx.lineTo((w / 6) * i, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, (h / 6) * i); ctx.lineTo(w, (h / 6) * i); ctx.stroke();
  }
  const swx = ship.x * sx, swy = ship.y * sy;
  const sweepA = (Date.now() / 900) % (Math.PI * 2);
  const sweepG = ctx.createConicGradient ? ctx.createConicGradient(sweepA, swx, swy) : null;
  if (sweepG) {
    sweepG.addColorStop(0, 'rgba(126,240,212,0.20)');
    sweepG.addColorStop(0.12, 'rgba(126,240,212,0)');
    sweepG.addColorStop(1, 'rgba(126,240,212,0)');
    ctx.fillStyle = sweepG;
    ctx.beginPath(); ctx.arc(swx, swy, 70, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(126,240,212,0.3)';
  ctx.beginPath(); ctx.arc(swx, swy, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(swx, swy, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,196,107,0.5)';
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(157,184,204,0.8)';
  ctx.font = '700 9px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR KESTREL-9', 6, 12);

  for (const neb of sector.nebulae) {
    ctx.fillStyle = 'hsla(' + neb.hue + ', 80%, 55%, 0.16)';
    ctx.beginPath(); ctx.arc(neb.x * sx, neb.y * sy, neb.radius * sx, 0, Math.PI * 2); ctx.fill();
  }
  // The chart so far: constellation lines across the whole sector.
  if (game.chart && game.chart.order.length > 1) {
    ctx.strokeStyle = 'rgba(255,196,107,0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    game.chart.order.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x * sx, p.y * sy); else ctx.lineTo(p.x * sx, p.y * sy);
    });
    ctx.stroke();
  }
  if (game.comet && game.comet.active) {
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.arc(game.comet.x * sx, game.comet.y * sy, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(191,233,255,0.6)';
    ctx.beginPath(); ctx.arc(game.comet.x * sx, game.comet.y * sy, 6 + Math.sin(Date.now() / 200) * 1.5, 0, Math.PI * 2); ctx.stroke();
  }
  for (const p of sector.planets) {
    if (!p.known) continue;
    ctx.fillStyle = p.charted ? '#7ef0d4' : p.hint === 'danger' ? '#ff8fa3' : p.hint === 'rich' ? '#ffc46b' : '#cfe4f5';
    ctx.beginPath(); ctx.arc(p.x * sx, p.y * sy, p.charted ? 2.4 : 3.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of sector.stations) {
    if (!s.known) continue;
    ctx.fillStyle = '#7ef0d4';
    ctx.fillRect(s.x * sx - 3, s.y * sy - 3, 6, 6);
  }
  for (const a of sector.anomalies) {
    if (!a.known || a.resolved) continue;
    ctx.fillStyle = '#ff8fa3';
    ctx.beginPath(); ctx.arc(a.x * sx, a.y * sy, 3, 0, Math.PI * 2); ctx.fill();
  }
  if (sector.beacon.known || game.charted >= game.goal) {
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath(); ctx.arc(sector.beacon.x * sx, sector.beacon.y * sy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,0.6)';
    ctx.beginPath(); ctx.arc(sector.beacon.x * sx, sector.beacon.y * sy, 8, 0, Math.PI * 2); ctx.stroke();
  }
  // The contract's next stop, ringed in pink.
  const cTarget = contractTarget(game.contract, game);
  if (cTarget) {
    ctx.strokeStyle = 'rgba(255,179,217,0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cTarget.x * sx, cTarget.y * sy, 7, 0, Math.PI * 2); ctx.stroke();
  }
  // The ship, with its heading.
  ctx.save();
  ctx.translate(ship.x * sx, ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0); ctx.lineTo(-4, -3.5); ctx.lineTo(-4, 3.5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
