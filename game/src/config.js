// config.js — every tuning number for the charter in one place, so the route
// decisions (fuel vs. distance, rim risk vs. rim reward) can be balanced here.

export const WORLD = {
  width: 6400,
  height: 6400,
  charterSeconds: 480,        // eight minutes on the clock
  chartGoal: 12,              // worlds to chart before the beacon will answer (standard charter)
};

// Three charters, three clocks: the same sector asks different routes of
// you when the clock and the quota change. Grand Tour draws a fourth figure.
export const CHARTERS = [
  { id: 'sprint', name: 'Sprint Survey', seconds: 300, goal: 8, blurb: '5:00 · 8 worlds · no wasted burns' },
  { id: 'standard', name: 'Standard Charter', seconds: 480, goal: 12, blurb: '8:00 · 12 worlds · the classic survey' },
  { id: 'grand', name: 'Grand Tour', seconds: 720, goal: 16, blurb: '12:00 · 16 worlds · four constellations' },
];

export const SHIP = {
  radius: 13,
  thrust: 260,                // px/s^2 while a thrust key is held
  boostMultiplier: 1.9,
  drag: 0.12,                 // gentle space drag: drift is nearly free
  maxSpeed: 460,
  fuelMax: 100,
  fuelPerSecond: 3.35,        // thrust burn; boost burns triple
  hullMax: 100,
  gravityStrength: 52000,     // planet pull: slingshots save fuel
  gravityRange: 420,
};

export const SCANNER = {
  range: 780,
  cooldownSeconds: 2.2,
  pingSeconds: 0.9,
};

export const SURVEY = {
  sweetArc: 0.45,             // half-width (radians) of the survey's perfect line
  sweetSpeed: 0.85,           // how fast the perfect line travels the ring
  sweetBoost: 1.6,            // survey speed while holding the perfect line
  perfectRatio: 0.65,         // share of the survey on the line for a PERFECT chart
  perfectBonus: 1.15,         // data bonus for a perfect chart
  range: 150,                 // stay inside this ring around a world
  seconds: 3.5,               // hold the ring this long to chart it
  dangerSeconds: 5.2,         // dangerous worlds take longer — and pay more
  gasSecondsFactor: 1.25,     // giants are slow to read
  driftTolerance: 190,        // faster than this and the survey stalls
};

// Chart three worlds without docking and the Cartographer's Flow pays a
// data bonus on every chart until you dock: push one more world, or play safe?
export const FLOW = {
  streakNeeded: 3,
  dataBonus: 0.15,
};

// The chart is drawn as constellations: every four charted worlds complete
// a named figure, paying bonus data and triangulating one hidden world.
export const CHART = {
  starsPerConstellation: 4,
  completionBonus: 40,
};

// Station contracts: a reason to choose this route over that one.
export const CONTRACTS = {
  isotopes: { need: 2, data: 70, salvage: 25 },
  rim:      { data: 55, salvage: 20 },
  kind:     { data: 45, salvage: 15 },
  anomaly:  { data: 40, salvage: 30 },
  rich:     { data: 50, salvage: 20 },
};

export const REWARDS = {
  dataInner: [30, 55],        // data cores by rim distance
  dataMid: [55, 95],
  dataRim: [95, 160],
  salvageChance: 0.55,
  isotopeChance: 0.3,
};

export const HAZARDS = {
  asteroidDamage: 8,
  radiationPerSecond: 2.1,
  stormWarningSeconds: 6,
  stormSeconds: 14,
  stormPush: 130,
};

export const UPGRADES = [
  { id: 'tank',    name: 'Auxiliary Fuel Tank', cost: 40, desc: '+40 maximum fuel. Longer legs between stations.', max: 3 },
  { id: 'scanner', name: 'Wideband Scanner',    cost: 35, desc: '+260 scan range. See the rim before it sees you.', max: 3 },
  { id: 'shield',  name: 'Ablative Shielding',  cost: 45, desc: 'Halves asteroid and radiation damage.', max: 2 },
  { id: 'engine',  name: 'Ion Trim Engine',     cost: 30, desc: '+22% thrust, same fuel burn. Brake later, arrive sooner.', max: 3 },
  { id: 'refuel',  name: 'Refuel',              cost: 12, desc: 'Fill the tanks to the brim.', max: 99 },
  { id: 'repair',  name: 'Hull Repair',         cost: 14, desc: 'Patch the hull back to full.', max: 99 },
];

export const PALETTE = {
  planetHues: [18, 38, 95, 150, 185, 215, 255, 290, 330],
};
