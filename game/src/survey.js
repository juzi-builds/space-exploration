// survey.js — charting a world and what it tells you. Hold the survey ring
// and the planet gives up data; sometimes it gives up a secret that changes
// where you fly next. Every find lands in the ship's log.

import { SURVEY, REWARDS } from './config.js';
import { mulberry32, range, chance, pick } from './random.js';
import { WORLD_KINDS, compassWord } from './sector.js';
import { shipSpeed } from './ship.js';

export function createSurvey() {
  return { target: null, progress: 0, stalled: false, sweetAngle: 0, aligned: false, alignTime: 0, totalTime: 0, frozen: false };
}

function angleGap(a, b) {
  let d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}

export function surveyCandidate(ship, sector) {
  let best = null, bestD = Infinity;
  for (const p of sector.planets) {
    if (p.charted) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.radius;
    if (d < SURVEY.range && d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Dangerous worlds and giants take longer to read; the ring knows it.
export function surveySecondsFor(planet) {
  let s = planet.danger ? SURVEY.dangerSeconds : SURVEY.seconds;
  if (planet.kind === 'gas') s *= SURVEY.gasSecondsFactor;
  return s;
}

// Advances the ring; returns a discovery object the moment a chart completes.
export function stepSurvey(survey, ship, sector, dt, rng) {
  const target = surveyCandidate(ship, sector);
  if (!target) { survey.target = null; survey.progress = 0; survey.stalled = false; survey.aligned = false; return null; }
  if (survey.target !== target) {
    survey.target = target; survey.progress = 0;
    // The line starts under your ship: the skill is holding it as it travels,
    // not chasing it from a cold start.
    survey.sweetAngle = Math.atan2(ship.y - target.y, ship.x - target.x);
    survey.alignTime = 0; survey.totalTime = 0;
  }
  // The perfect line: a gold arc travelling the ring. Hold your ship on it
  // and the chart fills faster; hold it most of the way and the survey is
  // PERFECT, worth bonus data. Chasing it is a small, constant decision.
  if (!survey.frozen) survey.sweetAngle += dt * SURVEY.sweetSpeed;
  const shipAngle = Math.atan2(ship.y - target.y, ship.x - target.x);
  survey.aligned = angleGap(shipAngle, survey.sweetAngle) < SURVEY.sweetArc;
  survey.stalled = shipSpeed(ship) > SURVEY.driftTolerance;
  if (!survey.stalled) {
    survey.totalTime += dt;
    if (survey.aligned) survey.alignTime += dt;
    survey.progress += (dt / surveySecondsFor(target)) * (survey.aligned ? SURVEY.sweetBoost : 1);
  }
  if (survey.progress >= 1) {
    survey.progress = 0;
    survey.target = null;
    const perfect = survey.totalTime > 0 && survey.alignTime / survey.totalTime >= SURVEY.perfectRatio;
    return completeSurvey(target, sector, rng, ship, perfect);
  }
  return null;
}

function dataFor(planet, rng) {
  const band = planet.ring === 'rim' ? REWARDS.dataRim : planet.ring === 'mid' ? REWARDS.dataMid : REWARDS.dataInner;
  return Math.round(range(rng, band[0], band[1]) * planet.richness);
}

const FLAVOUR = {
  lush: ['Choir-like birdsong on the comms band, source unknown.', 'Rivers braid into a delta shaped almost like a hand.', 'The forests lean toward the sunrise in perfect rows.'],
  ember: ['Glass fields tick as they cool in the long dusk.', 'A lava river spells nothing, beautifully, for a hundred miles.', 'The crust hums at a frequency the hull seems to like.'],
  frost: ['Ice crystals grow in spirals, like frozen handwriting.', 'A buried ocean knocks softly under the ice.', 'Auroras braid themselves into knots, then undo them.'],
  ocean: ['Something vast surfaces, considers us, and sinks again.', 'The whole sea breathes in a twelve-hour rhythm.', 'Phosphor plankton draw constellations that match no sky.'],
  desert: ['A city sleeps under the dunes, its towers still aligned.', 'The wind writes, erases, and rewrites the same word.', 'Glass from an ancient impact rings under the landing skids.'],
  crystal: ['The crystal forests chime in chords when the wind turns.', 'Refracted light paints the clouds in impossible colours.', 'A crystal spire points, precisely, at the Heart Beacon.'],
  gas: ['Storm bands wider than continents, turning for centuries.', 'Lightning walks the equator like a slow procession.', 'The giant\'s shadow swallows its moons one by one.'],
};

function secretFor(planet, sector, rng) {
  // Frost worlds keep the clearest records: their secrets reveal more often.
  const revealBias = planet.kind === 'frost' ? 0.16 : 0;
  const roll = rng();
  if (roll < 0.34 + revealBias) {
    const hidden = sector.planets.filter((p) => !p.known && !p.charted);
    if (hidden.length) {
      const target = pick(rng, hidden);
      target.known = true;
      target.hint = target.danger ? 'danger' : target.richness >= 1.35 ? 'rich' : 'fair';
      return { type: 'reveal', text: 'Signal triangulation from ' + planet.name + ' reveals ' + target.name + ' to the ' + compassWord(target.x - planet.x, target.y - planet.y) + ' — already marked on your chart.' };
    }
  }
  if (roll < 0.58) {
    const a = sector.anomalies.find((x) => !x.resolved);
    if (a) {
      a.known = true;
      return { type: 'reveal', text: 'A repeating whisper in the survey data points ' + compassWord(a.x - planet.x, a.y - planet.y) + '. Something out there is worth a closer look.' };
    }
  }
  if (roll < 0.78) {
    return { type: 'isotopes', amount: 1, text: 'The survey cores hum with stable isotopes — the charter office pays a bonus for these.' };
  }
  return { type: 'salvage', amount: Math.round(range(rng, 18, 34)), text: 'An old probe, intact, tumbles in low orbit. Its parts are worth good salvage.' };
}

export function completeSurvey(planet, sector, rng, ship, perfect) {
  planet.charted = true;
  planet.known = true;
  let data = dataFor(planet, rng);
  let salvage = chance(rng, REWARDS.salvageChance) ? Math.round(range(rng, 8, 26) * planet.richness) : 0;
  let isotopes = chance(rng, REWARDS.isotopeChance) ? 1 : 0;
  let hullDelta = 0;
  let note = '';
  // What a world is made of decides what the survey is worth — and costs.
  if (planet.kind === 'crystal') { data = Math.round(data * 1.25); note = 'Crystal resonance sharpens every reading — bonus data.'; }
  if (planet.kind === 'gas') { data = Math.round(data * 1.15); note = 'A giant takes patience and pays in storm data.'; }
  if (planet.kind === 'ocean') { salvage += Math.round(range(rng, 10, 20)); note = 'The sea gives up wreckage worth good salvage.'; }
  if (planet.kind === 'ember') {
    if (chance(rng, 0.55)) isotopes += 1;
    hullDelta = ship && ship.upgrades.shield > 0 ? -2 : -5;
    note = 'Ember glare singes the hull (' + hullDelta + '), but the cores are isotope-rich.';
  }
  if (planet.danger) { data = Math.round(data * 1.3); note = (note ? note + ' ' : '') + 'A dangerous world, charted anyway — the office pays extra for nerve.'; }
  if (perfect) { data = Math.round(data * SURVEY.perfectBonus); note = (note ? note + ' ' : '') + 'A perfect survey — the beam never left the line. Bonus data.'; }
  const secret = secretFor(planet, sector, rng);
  const kind = WORLD_KINDS[planet.kind];
  return {
    planet,
    perfect: !!perfect,
    data,
    salvage: salvage + (secret.type === 'salvage' ? secret.amount : 0),
    isotopes: isotopes + (secret.type === 'isotopes' ? secret.amount : 0),
    hullDelta,
    title: planet.name + (planet.epithet ? ', ' + planet.epithet : ''),
    body: kind.label + ' — ' + kind.blurb + '. ' + pick(rng, FLAVOUR[planet.kind]) + (note ? ' ' + note : ''),
    secretText: secret.text,
  };
}

export function resolveAnomaly(anomaly, sector, rng) {
  anomaly.resolved = true;
  if (anomaly.kind === 'derelict') {
    return { title: 'Derelict survey ship', body: 'The old Cartographer-class ship still holds its charts. Her captain left a note: "the rim pays, if you pack light."', salvage: Math.round(range(rng, 30, 55)), data: 25, fuel: 20 };
  }
  if (anomaly.kind === 'cache') {
    return { title: 'Supply cache', body: 'A charter cache, sealed and stocked. Whoever left it expected to come back.', salvage: 10, data: 0, fuel: 45 };
  }
  if (anomaly.kind === 'stormseed') {
    return { title: 'Storm seed', body: 'A knot of charged dust, winding itself up. Charted and marked — solar weather will follow it.', salvage: 0, data: 40, fuel: 0, stormSoon: true };
  }
  const hidden = sector.planets.filter((p) => !p.known);
  if (hidden.length) { const t = pick(rng, hidden); t.known = true; }
  return { title: 'Signal source', body: 'A beacon older than the charter, still counting something. Its rhythm triangulates a world you had not charted.', salvage: 5, data: 35, fuel: 0 };
}

export function anomalyCandidate(ship, sector) {
  for (const a of sector.anomalies) {
    if (a.resolved || !a.known) continue;
    if (Math.hypot(a.x - ship.x, a.y - ship.y) < 120) return a;
  }
  return null;
}

export function seededRng(seed, salt) { return mulberry32(seed * 7919 + salt); }
