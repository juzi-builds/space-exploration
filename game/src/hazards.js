// hazards.js — the rim bites: tumbling rocks, radiation weather, and solar
// storms that shove the ship off its line. Shielding argues back.

import { HAZARDS, SHIP } from './config.js';
import { damageFactor } from './ship.js';

export function createWeather() {
  return { stormIn: 75, stormLeft: 0, warned: false, pushAngle: 0 };
}

export function stepWeather(weather, dt, rng) {
  const events = [];
  if (weather.stormLeft > 0) {
    weather.stormLeft -= dt;
    if (weather.stormLeft <= 0) { weather.stormIn = 55 + rng() * 70; weather.warned = false; events.push('storm-over'); }
    return events;
  }
  weather.stormIn -= dt;
  if (weather.stormIn <= HAZARDS.stormWarningSeconds && !weather.warned) {
    weather.warned = true;
    weather.pushAngle = rng() * Math.PI * 2;
    events.push('storm-warning');
  }
  if (weather.stormIn <= 0) {
    weather.stormLeft = HAZARDS.stormSeconds;
    events.push('storm-start');
  }
  return events;
}

export function applyHazards(ship, sector, weather, dt, events) {
  const factor = damageFactor(ship);

  for (const field of sector.fields) {
    for (const rock of field.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      const dx = ship.x - rock.x, dy = ship.y - rock.y;
      const d = Math.hypot(dx, dy);
      const touch = rock.r + SHIP.radius;
      if (d < touch && d > 0.01) {
        const impact = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy);
        ship.x = rock.x + (dx / d) * touch;
        ship.y = rock.y + (dy / d) * touch;
        ship.vx = rock.vx + (dx / d) * impact * 0.55;
        ship.vy = rock.vy + (dy / d) * impact * 0.55;
        // Slow hands pass safely; fast hands pay in proportion to the hit.
        if (impact > 85) {
          const dmg = HAZARDS.asteroidDamage * (0.6 + impact / 300) * factor;
          ship.hull = Math.max(0, ship.hull - dmg);
          events.push({ type: 'asteroid-hit', x: ship.x, y: ship.y });
        }
      }
    }
  }

  let inRadiation = false;
  for (const neb of sector.nebulae) {
    if (Math.hypot(ship.x - neb.x, ship.y - neb.y) < neb.radius * 0.82) {
      inRadiation = true;
      ship.hull = Math.max(0, ship.hull - HAZARDS.radiationPerSecond * factor * dt);
    }
  }
  if (inRadiation && !ship._radWarned) { ship._radWarned = true; events.push({ type: 'radiation' }); }
  if (!inRadiation) ship._radWarned = false;

  if (weather.stormLeft > 0) {
    ship.vx += Math.cos(weather.pushAngle) * HAZARDS.stormPush * dt;
    ship.vy += Math.sin(weather.pushAngle) * HAZARDS.stormPush * dt;
  }
  return inRadiation;
}
