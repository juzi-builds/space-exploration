// comet.js — once a charter, a comet crosses the sector and does not wait.
// Catch it, hold station beside it for three seconds, and its tail gives up
// isotopes no planet sells. Miss it and the log mourns it briefly.

import { WORLD } from './config.js';
import { shipSpeed } from './ship.js';

export function createComet(rng, now = 0) {
  return { spawned: false, spawnAt: now + 50 + rng() * 45, active: false, x: 0, y: 0, vx: 0, vy: 0, progress: 0, done: false };
}

function spawn(comet, rng) {
  const edge = Math.floor(rng() * 4);
  const along = rng();
  if (edge === 0) { comet.x = -80; comet.y = along * WORLD.height; }
  else if (edge === 1) { comet.x = WORLD.width + 80; comet.y = along * WORLD.height; }
  else if (edge === 2) { comet.x = along * WORLD.width; comet.y = -80; }
  else { comet.x = along * WORLD.width; comet.y = WORLD.height + 80; }
  const tx = WORLD.width * (0.3 + rng() * 0.4), ty = WORLD.height * (0.3 + rng() * 0.4);
  const d = Math.hypot(tx - comet.x, ty - comet.y) || 1;
  const speed = 58;
  comet.vx = ((tx - comet.x) / d) * speed;
  comet.vy = ((ty - comet.y) / d) * speed;
  comet.spawned = true;
  comet.active = true;
}

export function stepComet(comet, game, dt) {
  const events = [];
  if (!comet.spawned && game.time >= comet.spawnAt) { spawn(comet, game.rng); events.push('comet-spawn'); }
  if (!comet.active) return events;
  comet.x += comet.vx * dt;
  comet.y += comet.vy * dt;
  if (comet.x < -200 || comet.x > WORLD.width + 200 || comet.y < -200 || comet.y > WORLD.height + 200) {
    comet.active = false;
    events.push('comet-gone');
    return events;
  }
  const d = Math.hypot(game.ship.x - comet.x, game.ship.y - comet.y);
  if (d < 160 && shipSpeed(game.ship) < 215) {
    comet.progress += dt / 3;
    if (comet.progress >= 1) { comet.active = false; comet.done = true; events.push('comet-done'); }
  } else {
    comet.progress = Math.max(0, comet.progress - dt / 6);
  }
  return events;
}
