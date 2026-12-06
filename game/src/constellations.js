// constellations.js — the chart itself, drawn across the dark. Every world
// you chart becomes a star in the order you found it; four stars complete a
// named constellation, and a completed constellation pays bonus data and
// triangulates one more hidden world. Route choice, made visible.

import { CHART } from './config.js';

export const CONSTELLATION_NAMES = ['The Lantern', 'The Kestrel', 'The Sextant', 'The Compass'];

export function createChart() {
  return { order: [] };
}

// Records one charted world. Returns the constellation it completed, or null.
export function recordCharting(chart, planet) {
  chart.order.push(planet);
  if (chart.order.length % CHART.starsPerConstellation !== 0) return null;
  const index = chart.order.length / CHART.starsPerConstellation - 1;
  return {
    name: CONSTELLATION_NAMES[index] || 'The Cartographer',
    bonus: CHART.completionBonus,
    stars: chart.order.slice(index * CHART.starsPerConstellation),
  };
}

// The constellation currently being drawn: its name and how many stars it has.
export function constellationProgress(chart) {
  const done = Math.floor(chart.order.length / CHART.starsPerConstellation);
  if (done >= CONSTELLATION_NAMES.length) return null;
  return {
    name: CONSTELLATION_NAMES[done],
    have: chart.order.length % CHART.starsPerConstellation,
    need: CHART.starsPerConstellation,
  };
}

// Splits the chart into drawable segments: completed constellations (gold)
// and the one still being drawn (teal), each a list of worlds in chart order.
export function chartSegments(chart) {
  const segments = [];
  const per = CHART.starsPerConstellation;
  for (let i = 0; i < chart.order.length; i += per) {
    const stars = chart.order.slice(i, i + per);
    segments.push({ stars, complete: stars.length === per, name: CONSTELLATION_NAMES[i / per] || '' });
  }
  return segments;
}

// The nearest still-hidden world to a freshly charted one: a completed
// constellation's triangulation gift, so finishing a figure bends the route.
export function triangulateHiddenWorld(sector, from) {
  let best = null, bestD = Infinity;
  for (const p of sector.planets) {
    if (p.known || p.charted) continue;
    const d = Math.hypot(p.x - from.x, p.y - from.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    best.known = true;
    best.hint = best.danger ? 'danger' : best.richness >= 1.35 ? 'rich' : 'fair';
  }
  return best;
}
