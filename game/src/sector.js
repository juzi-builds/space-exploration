// sector.js — grows one charter's sector: worlds worth reaching, stations to
// spend salvage at, anomalies that change the plan, and the Heart Beacon far
// out on the rim. Richer worlds live further out; so does the trouble.

import { WORLD, PALETTE } from './config.js';
import { mulberry32, range, intRange, pick, chance, planetName, epithet, stationName } from './random.js';

export const WORLD_KINDS = {
  lush:    { label: 'Lush world',    blurb: 'green seas and slow weather' },
  ember:   { label: 'Ember world',   blurb: 'cracked crust, rivers of light' },
  frost:   { label: 'Frost world',   blurb: 'ice plains under a thin sky' },
  ocean:   { label: 'Ocean world',   blurb: 'one sea, no shore in sight' },
  desert:  { label: 'Dune world',    blurb: 'glass dunes and buried cities' },
  crystal: { label: 'Crystal world', blurb: 'forests that ring when the wind turns' },
  gas:     { label: 'Giant',         blurb: 'banded storms wider than continents' },
};

function ringOf(x, y) {
  const cx = WORLD.width / 2, cy = WORLD.height / 2;
  const d = Math.hypot(x - cx, y - cy) / (WORLD.width / 2);
  return d < 0.34 ? 'inner' : d < 0.68 ? 'mid' : 'rim';
}

function farEnough(list, x, y, gap) {
  return list.every((p) => Math.hypot(p.x - x, p.y - y) > gap);
}

export function generateSector(seed) {
  const rng = mulberry32(seed);
  const usedNames = new Set();
  const planets = [];
  const stations = [];
  const anomalies = [];
  const fields = [];
  const nebulae = [];

  const cx = WORLD.width / 2, cy = WORLD.height / 2;
  const home = { x: cx, y: cy };

  // 27 worlds scattered with breathing room, denser near home, richer at the
  // rim. The first three sit inside opening-scan range, so no charter starts blind.
  let guard = 0;
  while (planets.length < 27 && guard++ < 4000) {
    const angle = rng() * Math.PI * 2;
    const dist = planets.length < 3
      ? range(rng, 470, 690)
      : 420 + Math.pow(rng(), 0.72) * (WORLD.width / 2 - 520);
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    if (!farEnough(planets, x, y, planets.length < 3 ? 380 : 430) || Math.hypot(x - cx, y - cy) < 380) continue;
    const ring = ringOf(x, y);
    const kind = pick(rng, Object.keys(WORLD_KINDS));
    planets.push({
      id: 'p' + planets.length,
      x, y,
      radius: kind === 'gas' ? range(rng, 62, 84) : range(rng, 30, 54),
      hue: pick(rng, PALETTE.planetHues),
      kind,
      ring,
      name: planetName(rng, usedNames),
      epithet: chance(rng, 0.4) ? epithet(rng) : '',
      rings: chance(rng, 0.28),
      moons: intRange(rng, 0, 3),
      richness: ring === 'rim' ? range(rng, 1.5, 2.3) : ring === 'mid' ? range(rng, 1.0, 1.5) : range(rng, 0.6, 1.0),
      known: false,       // revealed by a scan
      charted: false,     // surveyed and logged
      hint: null,         // 'rich' | 'poor' | 'danger' once scanned
      danger: ring === 'rim' && chance(rng, 0.4),
      phase: rng() * Math.PI * 2,
    });
  }

  // 5 stations: one near home, the rest spread so a route is always a decision.
  guard = 0;
  while (stations.length < 5 && guard++ < 2000) {
    const angle = rng() * Math.PI * 2;
    const dist = stations.length === 0 ? range(rng, 520, 700) : range(rng, 1100, WORLD.width / 2 - 500);
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    if (!farEnough(stations, x, y, 1300) || !farEnough(planets, x, y, 360)) continue;
    stations.push({ id: 's' + stations.length, x, y, name: stationName(rng, usedNames), known: stations.length === 0, phase: rng() * Math.PI * 2 });
  }

  // 6 anomalies: derelicts, signal sources and strange weather that rewrite plans.
  const anomalyKinds = ['derelict', 'signal', 'stormseed', 'cache', 'derelict', 'signal'];
  guard = 0;
  while (anomalies.length < 6 && guard++ < 2000) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 900, WORLD.width / 2 - 420);
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    if (!farEnough(anomalies, x, y, 900) || !farEnough(planets, x, y, 300)) continue;
    anomalies.push({ id: 'a' + anomalies.length, x, y, kind: anomalyKinds[anomalies.length], known: false, resolved: false, phase: rng() * Math.PI * 2 });
  }

  // Asteroid fields and radiation nebulae: the rim bites. Fields keep clear
  // of survey rings, though: a rock parked in the ring makes charting a
  // lottery, and the rim is meant to bite on the way there, not at the desk.
  for (let i = 0; i < 7; i++) {
    let fx = 0, fy = 0;
    for (let attempt = 0; attempt < 14; attempt++) {
      const angle = rng() * Math.PI * 2;
      const dist = range(rng, 800, WORLD.width / 2 - 400);
      fx = cx + Math.cos(angle) * dist; fy = cy + Math.sin(angle) * dist;
      if (planets.every((p) => Math.hypot(p.x - fx, p.y - fy) > p.radius + 430)) break;
    }
    const rocks = [];
    const n = intRange(rng, 9, 16);
    for (let j = 0; j < n; j++) {
      rocks.push({ x: fx + range(rng, -260, 260), y: fy + range(rng, -260, 260), r: range(rng, 10, 26), vx: range(rng, -9, 9), vy: range(rng, -9, 9), spin: range(rng, -0.4, 0.4), rot: rng() * 6.28, seed: rng() * 100 });
    }
    fields.push({ x: fx, y: fy, radius: 320, rocks });
  }
  for (let i = 0; i < 5; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 1200, WORLD.width / 2 - 300);
    nebulae.push({ x: cx + Math.cos(angle) * dist, y: cy + Math.sin(angle) * dist, radius: range(rng, 380, 620), hue: pick(rng, [275, 320, 200, 160]), phase: rng() * 6.28 });
  }

  // The Heart Beacon: far corner, the charter's whole point.
  const beaconAngle = rng() * Math.PI * 2;
  const beacon = {
    x: cx + Math.cos(beaconAngle) * (WORLD.width / 2 - 380),
    y: cy + Math.sin(beaconAngle) * (WORLD.height / 2 - 380),
    known: false,
  };

  return { seed, home, planets, stations, anomalies, fields, nebulae, beacon };
}

export function nearestOf(list, x, y, filter) {
  let best = null, bestD = Infinity;
  for (const item of list) {
    if (filter && !filter(item)) continue;
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best ? { item: best, dist: bestD } : null;
}

export function compassWord(dx, dy) {
  const names = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const a = Math.atan2(dy, dx);
  const idx = Math.round(((a / (Math.PI * 2)) % 1 + 1) % 1 * 8) % 8;
  return names[idx];
}
