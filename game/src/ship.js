// ship.js — thrust you can see and drift you can feel. Fuel burns only while
// the engines burn; gravity is free, so a slingshot past a world is the
// cartographer's oldest trick for saving a tank.

import { SHIP, WORLD } from './config.js';

export function createShip(home) {
  return {
    // Spawn clear of the home world's survey ring and its gravity: the first
    // chart should be flown, not inherited by sitting still.
    x: home.x + (home.radius || 40) + SHIP.gravityRange + 160, y: home.y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    fuelMax: SHIP.fuelMax,
    hull: SHIP.hullMax,
    hullMax: SHIP.hullMax,
    thrusting: false,
    boosting: false,
    thrustAngle: 0,
    upgrades: { tank: 0, scanner: 0, shield: 0, engine: 0 },
    strandedTimer: 0,
  };
}

export function shipSpeed(ship) { return Math.hypot(ship.vx, ship.vy); }

export function thrustPower(ship) {
  return SHIP.thrust * (1 + ship.upgrades.engine * 0.22);
}

export function scanRange(ship) {
  return 780 + ship.upgrades.scanner * 260;
}

export function damageFactor(ship) {
  return ship.upgrades.shield > 0 ? Math.pow(0.5, ship.upgrades.shield) : 1;
}

// One physics step. `input` carries thrust axes; `planets` bend the course.
export function stepShip(ship, input, planets, dt, events) {
  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  ship.thrusting = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  ship.boosting = ship.thrusting && input.boost;

  if (ship.thrusting) {
    const len = Math.hypot(ax, ay) || 1;
    const power = thrustPower(ship) * (ship.boosting ? SHIP.boostMultiplier : 1);
    ship.vx += (ax / len) * power * dt;
    ship.vy += (ay / len) * power * dt;
    ship.thrustAngle = Math.atan2(ay, ax);
    const burn = SHIP.fuelPerSecond * (ship.boosting ? 3 : 1) * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    if (ship.fuel === 0 && events) events.push({ type: 'fuel-empty' });
  }

  // Gravity: every world pulls. Fall toward one and swing past it to gain speed for free.
  for (const p of planets) {
    const dx = p.x - ship.x, dy = p.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2);
    if (d > p.radius + 24 && d < SHIP.gravityRange + p.radius) {
      // Capped below full thrust: gravity can hold you, never trap you.
      // Inside the survey ring the cap drops further, and thrusting radially
      // outward sheds most of the pull — leaving a world should feel like
      // leaving, not wading.
      const cap = d < p.radius + 170 ? 135 : 210;
      let pull = Math.min(SHIP.gravityStrength / Math.max(d2, 9000) * 60, cap);
      if (ship.thrusting) {
        const outward = -(Math.cos(ship.thrustAngle) * (dx / d) + Math.sin(ship.thrustAngle) * (dy / d));
        if (outward > 0.3) pull *= 0.55;
      }
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
    // Soft landing gear: the hull kisses the atmosphere instead of crashing.
    if (d < p.radius + SHIP.radius) {
      const push = (p.radius + SHIP.radius - d);
      ship.x -= (dx / (d || 1)) * push;
      ship.y -= (dy / (d || 1)) * push;
      const inward = (ship.vx * dx + ship.vy * dy) / (d || 1);
      if (inward > 0) { ship.vx -= (dx / d) * inward; ship.vy -= (dy / d) * inward; }
    }
  }

  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag; ship.vy *= drag;

  const speed = shipSpeed(ship);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a soft wall of charted space.
  const m = 60;
  if (ship.x < m) { ship.x = m; ship.vx = Math.max(0, ship.vx); }
  if (ship.y < m) { ship.y = m; ship.vy = Math.max(0, ship.vy); }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = Math.min(0, ship.vx); }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = Math.min(0, ship.vy); }

  if (speed > 24) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, dt * 5);
  }

  // Stranded: no fuel and barely moving. The rescue tug answers, eventually, at a price.
  if (ship.fuel <= 0 && shipSpeed(ship) < 26) ship.strandedTimer += dt;
  else ship.strandedTimer = 0;
}
