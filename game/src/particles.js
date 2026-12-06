// particles.js — the visible feel: engine exhaust that shows thrust and
// drift, survey sparks, discovery bursts and expanding scan rings.

export function createParticles() { return []; }

export function spawnExhaust(list, ship, dt) {
  if (!ship.thrusting) return;
  const n = ship.boosting ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const back = ship.thrustAngle + Math.PI + (Math.random() - 0.5) * 0.5;
    const speed = 130 + Math.random() * 120;
    list.push({
      x: ship.x - Math.cos(ship.thrustAngle) * 16,
      y: ship.y - Math.sin(ship.thrustAngle) * 16,
      vx: ship.vx * 0.35 + Math.cos(back) * speed,
      vy: ship.vy * 0.35 + Math.sin(back) * speed,
      life: 0.65 + Math.random() * 0.5,
      age: 0,
      size: ship.boosting ? 5 : 3.6,
      hue: ship.boosting ? 190 : 32,
      kind: 'exhaust',
    });
  }
}

export function spawnBurst(list, x, y, hue, count) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 60 + Math.random() * 180;
    list.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.8 + Math.random() * 0.7, age: 0, size: 2.5, hue, kind: 'spark' });
  }
}

export function spawnSurveySparks(list, ship, planet) {
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * Math.PI * 2;
    list.push({
      x: planet.x + Math.cos(a) * planet.radius,
      y: planet.y + Math.sin(a) * planet.radius,
      vx: (ship.x - planet.x) * 0.6, vy: (ship.y - planet.y) * 0.6,
      life: 0.7, age: 0, size: 2, hue: 160, kind: 'spark',
    });
  }
}

// A discovery lands as a ring rolling out from the world: the chart, made visible.
export function spawnPulse(list, x, y, hue, r0) {
  list.push({ x, y, vx: 0, vy: 0, life: 0.9, age: 0, size: 3, hue, kind: 'pulse', r: r0 || 10 });
}

export function stepParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96; p.vy *= 0.96;
    if (p.kind === 'pulse') p.r += dt * 300;
    if (p.age >= p.life) list.splice(i, 1);
  }
  if (list.length > 900) list.splice(0, list.length - 900);
}

export function drawParticles(ctx, list, cam) {
  for (const p of list) {
    const t = 1 - p.age / p.life;
    if (p.kind === 'pulse') {
      ctx.strokeStyle = 'hsla(' + p.hue + ', 95%, 72%, ' + (t * 0.8) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = 'hsla(' + p.hue + ', 95%, ' + (55 + t * 25) + '%, ' + (t * 0.85) + ')';
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size * (p.kind === 'exhaust' ? (1.6 - t) : 1), 0, Math.PI * 2);
    ctx.fill();
  }
}
