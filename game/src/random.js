// random.js — a tiny seeded generator so every charter is reproducible:
// the same seed always grows the same sector, the same names, the same luck.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function intRange(rng, lo, hi) { return Math.floor(range(rng, lo, hi + 1)); }
export function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
export function chance(rng, p) { return rng() < p; }

const NAME_HEADS = ['Vel', 'Thren', 'Ost', 'Mir', 'Kael', 'Sor', 'Aun', 'Bel', 'Cor', 'Dra', 'Fen', 'Gal', 'Hal', 'Ivo', 'Jun', 'Kel', 'Lor', 'Mel', 'Nor', 'Pel', 'Rhu', 'Sel', 'Tar', 'Ul', 'Vor', 'Wen', 'Xal', 'Yar', 'Zel'];
const NAME_TAILS = ['ara', 'une', 'is', 'ora', 'ek', 'ath', 'ina', 'or', 'esh', 'ia', 'um', 'ova', 'il', 'enna', 'os', 'ira', 'une', 'athis', 'ova', 'ekh'];
const NAME_EPITHETS = ['the Patient', 'the Ember', 'the Shallows', 'the Widow', 'the Lantern', 'the Anvil', 'the Choir', 'the Drift', 'the Garden', 'the Vault', 'the Mirror', 'the Howling'];

export function planetName(rng, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = pick(rng, NAME_HEADS) + pick(rng, NAME_TAILS);
    if (!used.has(name)) { used.add(name); return name; }
  }
  const fallback = 'World ' + used.size;
  used.add(fallback);
  return fallback;
}

export function epithet(rng) { return pick(rng, NAME_EPITHETS); }

export function stationName(rng, used) {
  const base = pick(rng, ['Kestrel', 'Lantern', 'Tollhouse', 'Wayfarer', 'Anvil', 'Compass', 'Hearth', 'Signal']);
  const name = base + ' ' + pick(rng, ['Station', 'Depot', 'Rest', 'Anchorage']);
  if (used.has(name)) return name + ' II';
  used.add(name);
  return name;
}
