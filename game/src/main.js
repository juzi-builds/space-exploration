// main.js — the charter itself: title, flight, docking, the clock, and the
// win. Everything else is a module with one job; this file conducts them.
//   config.js          every tuning number + the three charter presets
//   sector.js          seeded sector generation (planets, stations, hazards)
//   ship.js            thrust, drift, gravity slingshots, soft landings
//   scanner.js         the ping that reveals rich / poor / dangerous worlds
//   survey.js          hold-the-ring surveys, yields, anomalies, secrets
//   station.js         docking, upgrades, refuel and repair
//   contracts.js       station work that bends your route
//   constellations.js  charted worlds drawn as named figures on the chart
//   hazards.js         asteroid fields, radiation nebulae, solar storms
//   comet.js           the once-a-charter comet that will not wait
//   tutorial.js        first-flight coaching that retires itself
//   particles.js       exhaust, bursts, discovery pulses
//   render.js          planets, stations, beacon, edge markers
//   hud.js             resources, objective, ship's log, minimap
//   audio.js           procedural WebAudio sfx, no audio files
//   input.js           keyboard + mouse, pressed-edge detection

import { WORLD, FLOW, CHARTERS } from './config.js';
import { generateSector, nearestOf, compassWord } from './sector.js';
import { createShip, stepShip, shipSpeed } from './ship.js';
import { createInput, consumePresses } from './input.js';
import { createScanner, fireScan, stepScanner } from './scanner.js';
import { createSurvey, stepSurvey, surveyCandidate, anomalyCandidate, resolveAnomaly, seededRng } from './survey.js';
import { stationCandidate, dockCatalogue, canBuy, buyUpgrade, upgradeLevel } from './station.js';
import { offerContract, contractMetByDiscovery, contractMetByAnomaly, contractDeliverable, contractLine } from './contracts.js';
import { createWeather, stepWeather, applyHazards } from './hazards.js';
import { createParticles, spawnExhaust, spawnBurst, spawnPulse, spawnSurveySparks, stepParticles } from './particles.js';
import { createCamera, updateCamera, buildStarfield, drawScene } from './render.js';
import { createChart, recordCharting, constellationProgress, triangulateHiddenWorld } from './constellations.js';
import { createTutorial, tutorialHint } from './tutorial.js';
import { createComet, stepComet } from './comet.js';
import { grabHud, updateHud, setObjective, logEntry, showPrompt, showToast, drawMinimap, formatClock } from './hud.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d');
const minimapCtx = document.getElementById('minimap').getContext('2d');
const hud = grabHud();
const input = createInput(canvas);
const audio = createAudio();

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const startSeed = Number(params.get('seed')) || 7;
let currentSeed = startSeed;

let game = null;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

let selectedCharter = CHARTERS[1];

function newGame(seed, charter = selectedCharter) {
  const sector = generateSector(seed);
  const ship = createShip(sector.home);
  // Keep the spawn clear of every survey ring and gravity well, whichever
  // way the sector rolled: the first chart is flown, never inherited.
  for (let guard = 0; guard < 24; guard++) {
    const crowded = sector.planets.some((p) => Math.hypot(p.x - ship.x, p.y - ship.y) < p.radius + 460);
    if (!crowded) break;
    ship.x += 140;
  }
  game = {
    seed,
    charter,
    goal: charter.goal,
    sector,
    ship,
    scanner: createScanner(),
    survey: createSurvey(),
    chart: createChart(),
    weather: createWeather(),
    particles: createParticles(),
    cam: createCamera(),
    stars: buildStarfield(seed),
    rng: seededRng(seed, 99),
    state: 'title',
    time: 0,
    timeLeft: charter.seconds,
    data: 0,
    salvage: 0,
    isotopes: 0,
    charted: 0,
    marker: null,
    dockedAt: null,
    dockedOnce: false,
    tutorial: createTutorial(),
    comet: createComet(seededRng(seed, 77)),
    contract: null,
    streak: 0,
    flowOn: false,
    shake: 0,
    inRadiation: false,
    surveyTickAt: 0,
    beaconAnnounced: false,
    lowFuelWarned: false,
  };
  game.tutorial.homeX = ship.x;
  game.tutorial.homeY = ship.y;
  game.cam.x = ship.x - canvas.width / 2;
  game.cam.y = ship.y - canvas.height / 2;
  hud.log.innerHTML = '';
  logEntry(hud, 'Charter signed: <b>' + charter.name + '</b>. ' + Math.round(charter.seconds / 60) + ' minutes, ' + charter.goal + ' worlds, one beacon. <b>Scan first</b> — the dark is full of shortcuts.', '', formatClock(charter.seconds));
  setObjective(hud, 'Chart ' + charter.goal + ' worlds, then reach the Heart Beacon in the far rim. Press SPACE to scan.');
  updateHud(hud, game);
  return game;
}

function clockText() { return formatClock(game.timeLeft); }

function startCharter() {
  game.state = 'playing';
  game.comet = createComet(game.rng, game.time); // the comet clock starts now, not on the title screen
  document.getElementById('overlay-title').classList.add('hidden');
  audio.unlock();
  const first = fireScan(game.scanner, game.ship, game.sector);
  audio.scan();
  if (first && first.length) {
    logEntry(hud, 'Opening scan resolves <b>' + first.length + ' contacts</b>. The nearest worlds are marked on your chart.', 'good', clockText());
  }
}

function endCharter(won, headline, lede) {
  game.state = 'ended';
  setObjective(hud, won ? 'Charter complete. The atlas is yours — the office pays in full.' : 'Charter ended. The sector keeps its secrets, this time.');
  audio.thrust(false);
  if (won) audio.win(); else audio.lose();
  const score = game.data + game.isotopes * 40 + game.charted * 25 + (won ? Math.round(game.timeLeft) * 2 : 0);
  document.getElementById('end-kicker').textContent = won ? 'CHARTER COMPLETE' : 'CHARTER ENDED';
  document.getElementById('end-title').textContent = headline;
  document.getElementById('end-lede').textContent = lede;
  document.getElementById('end-stats').innerHTML =
    stat(game.charted + '/' + game.goal, 'WORLDS CHARTED') +
    stat(game.data, 'DATA CORES') +
    stat(game.isotopes, 'ISOTOPES') +
    stat(score, 'CHARTER SCORE');
  if (won) {
    spawnPulse(game.particles, game.sector.beacon.x, game.sector.beacon.y, 45, 900);
    spawnPulse(game.particles, game.sector.beacon.x, game.sector.beacon.y, 45, 520);
    spawnBurst(game.particles, game.sector.beacon.x, game.sector.beacon.y, 45, 60);
  }
  const grade = gradeFor(score, game.goal, won);
  if (grade.letter === 'S' || grade.letter === 'A') audio.fanfare();
  const prevBest = loadBest(game.charter.id);
  const newBest = score > prevBest;
  if (newBest) saveBest(game.charter.id, score);
  document.getElementById('end-grade').innerHTML =
    '<span class="grade-letter grade-' + grade.letter + '">' + grade.letter + '</span>' +
    '<span class="grade-text">' + grade.verdict + (newBest ? ' <b>New charter best!</b>' : prevBest ? ' Charter best: ' + prevBest + '.' : '') + '</span>';
  document.getElementById('end-atlas').innerHTML = buildAtlas(score, won);
  document.getElementById('overlay-end').classList.remove('hidden');
  logEntry(hud, '<b>' + headline + '</b> Final score ' + score + '.', won ? 'good' : 'warn', clockText());
}

function stat(v, k) { return '<div class="stat"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>'; }

// The charter office grades every survey. S is a legend; D is a warning.
function gradeFor(score, goal, won) {
  if (won && score >= goal * 150) return { letter: 'S', verdict: 'Legendary survey. The office frames this one.' };
  if (score >= goal * 120) return { letter: 'A', verdict: 'A masterful charter — the rim barely touched you.' };
  if (score >= goal * 90) return { letter: 'B', verdict: 'A strong survey, cleanly flown.' };
  if (score >= goal * 60) return { letter: 'C', verdict: 'The charter is honoured. The rim kept some secrets.' };
  return { letter: 'D', verdict: 'A thin chart. The next cartographer inherits your warnings.' };
}

// Best score per charter, kept on this machine between flights.
function loadBest(charterId) {
  try { return Number(localStorage.getItem('sc-best-' + charterId)) || 0; } catch (e) { return 0; }
}
function saveBest(charterId, score) {
  try { localStorage.setItem('sc-best-' + charterId, String(score)); } catch (e) { /* private mode */ }
}
function refreshBestLabels() {
  charterButtons.forEach((b) => {
    let span = b.querySelector('.best');
    if (!span) { span = document.createElement('span'); span.className = 'best'; b.appendChild(span); }
    const best = loadBest(b.dataset.charter);
    span.textContent = best ? 'BEST ' + best : '';
  });
}

// The atlas: every world you charted, in the order you found it, the figures
// they drew, and where the score came from. The charter's paper trail.
function buildAtlas(score, won) {
  const rows = game.chart.order.map((p, i) =>
    '<div class="atlas-row"><span class="atlas-n">' + (i + 1) + '</span>' +
    '<span class="atlas-name">' + p.name + '</span>' +
    '<span class="atlas-kind">' + p.kind + (p.ring === 'rim' ? ' · rim' : '') + '</span>' +
    '<span class="atlas-data">+' + (p.dataEarned || 0) + ' data</span></div>').join('');
  const figures = [];
  for (let i = 0; i + 4 <= game.chart.order.length; i += 4) figures.push(game.chart.order[i].figureName);
  const figureLine = figures.length
    ? '<div class="atlas-figures">Constellations completed: ' + figures.join(' · ') + '</div>' : '';
  const timeLine = won ? ' · time bonus +' + Math.round(game.timeLeft) * 2 : '';
  return '<div class="atlas-title">THE ATLAS — ' + game.charter.name.toUpperCase() + '</div>' +
    '<div class="atlas-grid">' + (rows || '<div class="atlas-row">No worlds charted. The dark keeps its secrets.</div>') + '</div>' +
    figureLine +
    '<div class="atlas-score">Score: data ' + game.data + ' · isotopes +' + game.isotopes * 40 +
    ' · worlds +' + game.charted * 25 + timeLine + ' = <b>' + score + '</b></div>';
}

function completeContract(how) {
  const c = game.contract;
  if (!c) return;
  game.contract = null;
  game.data += c.data;
  game.salvage += c.salvage;
  audio.buy();
  showToast(hud, 'CONTRACT COMPLETE', c.title, how + ' Paid: +' + c.data + ' data · +' + c.salvage + ' salvage. Stations always have more work.');
  logEntry(hud, '<b>Contract complete:</b> ' + c.title + ' (+' + c.data + ' data, +' + c.salvage + ' salvage).', 'good', clockText());
}

function applyDiscovery(d) {
  game.streak += 1;
  const flowBonus = game.flowOn ? Math.round(d.data * FLOW.dataBonus) : 0;
  d.planet.dataEarned = d.data + flowBonus;
  game.data += d.data + flowBonus;
  game.salvage += d.salvage;
  game.isotopes += d.isotopes;
  game.charted += 1;
  if (d.hullDelta) {
    game.ship.hull = Math.max(1, game.ship.hull + d.hullDelta);
    game.shake = Math.max(game.shake, 3);
  }
  audio.discovery();
  if (d.perfect) audio.perfectSurvey();
  spawnBurst(game.particles, d.planet.x, d.planet.y, d.planet.hue, 42);
  spawnPulse(game.particles, d.planet.x, d.planet.y, d.planet.hue, d.planet.radius + 8);
  d.planet.flashAt = game.time;
  // The chart grows a star; every fourth star completes a constellation.
  const figure = recordCharting(game.chart, d.planet);
  let figureLine = '';
  if (figure) {
    game.data += figure.bonus;
    audio.reveal();
    for (const star of figure.stars) { star.figureName = figure.name; spawnPulse(game.particles, star.x, star.y, 45, star.radius + 10); }
    const found = triangulateHiddenWorld(game.sector, d.planet);
    figureLine = ' Constellation ' + figure.name + ' complete (+' + figure.bonus + ' data)' +
      (found ? ' — its lines triangulate ' + found.name + ' to the ' + compassWord(found.x - d.planet.x, found.y - d.planet.y) + '.' : '.');
    logEntry(hud, '<b>Constellation complete:</b> ' + figure.name + ' (+' + figure.bonus + ' data).' +
      (found ? ' Triangulation marks <b>' + found.name + '</b> on your chart.' : ''), 'good', clockText());
  }
  const gains = ['+' + (d.data + flowBonus) + ' data' + (flowBonus ? ' (Flow +' + flowBonus + ')' : '') + (d.perfect ? ' · PERFECT' : '')];
  if (d.salvage) gains.push('+' + d.salvage + ' salvage');
  if (d.isotopes) gains.push('+' + d.isotopes + ' isotope');
  showToast(hud, figure ? 'CONSTELLATION COMPLETE · ' + game.charted + ' OF ' + game.goal : 'WORLD CHARTED · ' + game.charted + ' OF ' + game.goal, d.title, d.body + ' ' + gains.join(' · ') + '.' + figureLine);
  logEntry(hud, '<b>' + d.title + '</b> charted (' + gains.join(', ') + '). ' + d.secretText, 'good', clockText());
  if (!game.flowOn && game.streak >= FLOW.streakNeeded) {
    game.flowOn = true;
    logEntry(hud, '<b>Cartographer\'s Flow:</b> ' + game.streak + ' worlds without docking — charts pay +' + Math.round(FLOW.dataBonus * 100) + '% data until you dock.', 'good', clockText());
  }
  if (contractMetByDiscovery(game.contract, d.planet)) completeContract(d.planet.name + ' settles it.');
  refreshObjective();
}

function refreshObjective() {
  if (game.charted >= game.goal) {
    if (!game.beaconAnnounced) {
      game.beaconAnnounced = true;
      game.sector.beacon.known = true;
      showToast(hud, 'THE BEACON WAKES', game.goal + ' worlds charted', 'The Heart Beacon answers at last. Fly to it before the charter clock dies — it is marked on your chart.');
      logEntry(hud, '<b>The Heart Beacon answers.</b> ' + game.goal + ' worlds charted; the beacon is marked. Come home.', 'good', clockText());
      audio.reveal();
    }
    setObjective(hud, 'Reach the Heart Beacon — ' + Math.round(Math.hypot(game.sector.beacon.x - game.ship.x, game.sector.beacon.y - game.ship.y)) + ' away. Watch your fuel.');
  } else {
    const flow = game.flowOn ? ' Flow active: +' + Math.round(FLOW.dataBonus * 100) + '% data until you dock.' : '';
    const prog = constellationProgress(game.chart);
    const figure = prog ? ' Constellation ' + prog.name + ': ' + prog.have + '/' + prog.need + ' stars.' : '';
    const contract = contractLine(game.contract, game);
    setObjective(hud, 'Chart ' + (game.goal - game.charted) + ' more worlds, then reach the Heart Beacon. The far rim pays best.' + figure + flow + (contract ? ' ' + contract : ''));
  }
}

function describeReveal(revealed) {
  if (!revealed || !revealed.length) {
    logEntry(hud, 'Scan returns static. Nothing new in range — fly on and ping again.', '', clockText());
    return;
  }
  audio.reveal();
  // The scan answers on the glass: every new contact pulses where it sits.
  for (const r of revealed) {
    spawnPulse(game.particles, r.item.x, r.item.y, r.kind === 'anomaly' ? 340 : r.kind === 'beacon' ? 45 : 160, 14);
  }
  const parts = revealed.map((r) => {
    if (r.kind === 'planet') return '<b>' + r.item.name + '</b>' + (r.item.hint === 'rich' ? ' (rich)' : r.item.hint === 'danger' ? ' (dangerous)' : '');
    if (r.kind === 'station') return '<b>' + r.item.name + '</b> (station)';
    if (r.kind === 'beacon') return '<b>the Heart Beacon</b>';
    return '<b>an anomaly</b>';
  });
  logEntry(hud, 'Scan resolves ' + parts.join(', ') + '.', '', clockText());
}

function openDock(station) {
  game.state = 'docked';
  game.dockedAt = station;
  game.dockedOnce = true;
  if (game.flowOn) logEntry(hud, 'Docked — the Cartographer\'s Flow rests. Three fresh charts will wake it again.', '', clockText());
  game.streak = 0;
  game.flowOn = false;
  audio.dock();
  audio.thrust(false);
  document.getElementById('dock-kicker').textContent = 'DOCKED · SALVAGE ' + game.salvage;
  document.getElementById('dock-title').textContent = station.name;
  document.getElementById('dock-lede').textContent = 'The dockmaster waves you in. Salvage spends well here — range and shielding turn rim runs into routine.';
  renderDockItems();
  document.getElementById('overlay-dock').classList.remove('hidden');
}

function renderDockItems() {
  const box = document.getElementById('dock-items');
  box.innerHTML = '';
  renderContractRow(box);
  for (const def of dockCatalogue()) {
    const lvl = def.max < 99 ? ' · Lv ' + upgradeLevel(game.ship, def.id) + '/' + def.max : '';
    const row = document.createElement('div');
    row.className = 'dock-item';
    row.innerHTML = '<div class="grow"><div class="name">' + def.name + lvl + '</div><div class="desc">' + def.desc + '</div></div>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = def.cost + ' salvage';
    btn.disabled = !canBuy(game.ship, game.salvage, def);
    btn.addEventListener('click', () => {
      if (!canBuy(game.ship, game.salvage, def)) return;
      game.salvage -= def.cost;
      const note = buyUpgrade(game.ship, def);
      audio.buy();
      logEntry(hud, '<b>' + def.name + '</b> — ' + note, 'good', clockText());
      document.getElementById('dock-kicker').textContent = 'DOCKED · SALVAGE ' + game.salvage;
      renderDockItems();
      updateHud(hud, game);
    });
    row.appendChild(btn);
    box.appendChild(row);
  }
}

// The contract board: one job at a time. Deliver isotopes here, or sign
// for the station's standing offer and let it bend your next route.
function renderContractRow(box) {
  const station = game.dockedAt;
  if (!station) return;
  if (!game.contract && !station.offer) station.offer = offerContract(station, game.sector, game.rng);
  const row = document.createElement('div');
  row.className = 'dock-item contract';
  const btn = document.createElement('button');
  btn.type = 'button';
  if (game.contract) {
    const c = game.contract;
    row.innerHTML = '<div class="grow"><div class="name">Contract · ' + c.title + '</div><div class="desc">' + c.desc + ' Pays +' + c.data + ' data, +' + c.salvage + ' salvage.</div></div>';
    if (c.type === 'isotopes') {
      btn.textContent = 'Deliver ' + c.need + ' isotopes';
      btn.disabled = !contractDeliverable(c, game);
      btn.addEventListener('click', () => {
        if (!contractDeliverable(game.contract, game)) return;
        game.isotopes -= game.contract.need;
        completeContract('The dockmaster weighs the cores and nods.');
        station.offer = null;
        document.getElementById('dock-kicker').textContent = 'DOCKED · SALVAGE ' + game.salvage;
        renderDockItems();
        updateHud(hud, game);
        refreshObjective();
      });
    } else {
      btn.textContent = 'In progress';
      btn.disabled = true;
    }
  } else {
    const offer = station.offer;
    row.innerHTML = '<div class="grow"><div class="name">Contract · ' + offer.title + '</div><div class="desc">' + offer.desc + ' Pays +' + offer.data + ' data, +' + offer.salvage + ' salvage.</div></div>';
    btn.textContent = 'Accept contract';
    btn.addEventListener('click', () => {
      game.contract = offer;
      station.offer = null;
      audio.buy();
      logEntry(hud, '<b>Contract accepted:</b> ' + offer.title + ' — ' + offer.desc, 'good', clockText());
      renderDockItems();
      refreshObjective();
    });
  }
  row.appendChild(btn);
  box.appendChild(row);
}

function closeDock() {
  game.state = 'playing';
  game.dockedAt = null;
  document.getElementById('overlay-dock').classList.add('hidden');
  logEntry(hud, 'Undocked. The sector is waiting.', '', clockText());
}

function rescueTow() {
  const near = nearestOf(game.sector.stations, game.ship.x, game.ship.y);
  const toll = Math.round(game.data * 0.15);
  game.data -= toll;
  game.timeLeft = Math.max(5, game.timeLeft - 25);
  if (near) {
    game.ship.x = near.item.x + 90;
    game.ship.y = near.item.y + 40;
  }
  game.ship.vx = 0; game.ship.vy = 0;
  game.ship.fuel = Math.max(game.ship.fuel, 18);
  game.ship.strandedTimer = 0;
  showToast(hud, 'RESCUE TOW', 'The tug found you', 'Stranded and drifting, you were towed to ' + (near ? near.item.name : 'safety') + '. Toll: ' + toll + ' data and 25 seconds. Watch the gauge next time.');
  logEntry(hud, '<b>Rescue tow</b> to ' + (near ? near.item.name : 'safety') + ' — toll ' + toll + ' data, 25s. Emergency fuel aboard.', 'warn', clockText());
  audio.alarm();
}

function stepGame(dt) {
  const events = [];
  game.time += dt;
  if (!shotMode) game.timeLeft -= dt;

  if (input.markerScreen) {
    game.marker = { x: input.markerScreen.x + game.cam.x, y: input.markerScreen.y + game.cam.y };
    input.markerScreen = null;
  }
  if (game.marker && Math.hypot(game.marker.x - game.ship.x, game.marker.y - game.ship.y) < 40) game.marker = null;

  stepShip(game.ship, input, game.sector.planets, dt, events);
  spawnExhaust(game.particles, game.ship, dt);
  audio.thrust(game.ship.thrusting, game.ship.boosting);

  stepScanner(game.scanner, dt);
  if (input.scanPressed) {
    const revealed = fireScan(game.scanner, game.ship, game.sector);
    if (revealed) { audio.scan(); describeReveal(revealed); }
  }

  const discovery = stepSurvey(game.survey, game.ship, game.sector, dt, game.rng);
  if (game.survey.target && !game.survey.stalled) {
    spawnSurveySparks(game.particles, game.ship, game.survey.target);
    const tickGap = game.survey.aligned && !game.survey.stalled ? 0.16 : 0.28;
    if (game.time - game.surveyTickAt > tickGap) { game.surveyTickAt = game.time; audio.surveyTick(game.survey.progress + (game.survey.aligned ? 0.35 : 0)); }
  }
  if (discovery) applyDiscovery(discovery);

  const weatherEvents = stepWeather(game.weather, dt, game.rng);
  for (const ev of weatherEvents) {
    if (ev === 'storm-warning') { showToast(hud, 'SOLAR WEATHER', 'Storm front approaching', 'Charged wind will shove your ship sideways for a while. Short burns, steady hand.'); logEntry(hud, '<b>Solar storm</b> inbound — expect a sideways shove.', 'warn', clockText()); audio.alarm(); }
    if (ev === 'storm-over') logEntry(hud, 'The storm passes. The stars are still there.', '', clockText());
  }
  const cometEvents = stepComet(game.comet, game, dt);
  for (const ev of cometEvents) {
    if (ev === 'comet-spawn') { audio.comet(); showToast(hud, 'COMET INBOUND', 'A comet crosses the sector', 'It will not wait. Catch it, hold station beside it for three seconds, and its tail gives up isotopes no planet sells.'); logEntry(hud, '<b>Comet</b> crossing the sector — marked on your chart. It will not wait.', 'good', clockText()); }
    if (ev === 'comet-gone') logEntry(hud, 'The comet leaves the sector, unsurveyed. The log mourns it briefly.', '', clockText());
    if (ev === 'comet-done') { game.isotopes += 6; game.data += 40; audio.cometDone(); spawnBurst(game.particles, game.comet.x, game.comet.y, 200, 40); showToast(hud, 'COMET SURVEYED', 'The tail gives up its cores', 'Six stable isotopes and +40 data from a tail older than the sector charts. The office will want this story twice.'); logEntry(hud, '<b>Comet surveyed</b> — +6 isotopes, +40 data.', 'good', clockText()); }
  }
  game.inRadiation = applyHazards(game.ship, game.sector, game.weather, dt, events);
  for (const ev of events) {
    if (ev.type === 'asteroid-hit') { audio.hit(); game.shake = Math.max(game.shake, 7); spawnBurst(game.particles, ev.x, ev.y, 30, 14); logEntry(hud, 'Asteroid strike — hull at <b>' + Math.round(game.ship.hull) + '</b>. Slow down in the fields.', 'warn', clockText()); }
    if (ev.type === 'radiation') { logEntry(hud, 'Radiation weather — the hull is ticking down. Cross quickly or go around.', 'warn', clockText()); audio.alarm(); }
    if (ev.type === 'fuel-empty') logEntry(hud, '<b>Tanks dry.</b> Drift is free, but rescue is not. Aim for a station.', 'warn', clockText());
  }

  if (game.ship.fuel < game.ship.fuelMax * 0.25 && !game.lowFuelWarned) {
    game.lowFuelWarned = true;
    const near = nearestOf(game.sector.stations, game.ship.x, game.ship.y, (s) => s.known);
    logEntry(hud, 'Fuel under a quarter tank.' + (near ? ' Nearest known station: <b>' + near.item.name + '</b>, ' + compassWord(near.item.x - game.ship.x, near.item.y - game.ship.y) + '.' : ' Scan for a station.'), 'warn', clockText());
  }
  if (game.ship.fuel > game.ship.fuelMax * 0.4) game.lowFuelWarned = false;

  if (game.ship.strandedTimer > 8) rescueTow();

  // Context prompt + the E key. The tutorial advances every frame, even
  // while a survey prompt owns the line — otherwise its survey step would
  // never see the survey it is coaching.
  const hint = tutorialHint(game);
  const station = stationCandidate(game.ship, game.sector);
  const anomaly = anomalyCandidate(game.ship, game.sector);
  const surveyTarget = surveyCandidate(game.ship, game.sector);
  if (station) {
    showPrompt(hud, '<span class="key">E</span> Dock at ' + station.name);
    if (input.actionPressed && game.time > (game.undockGrace || 0)) openDock(station);
  } else if (anomaly) {
    showPrompt(hud, '<span class="key">E</span> Investigate the anomaly');
    if (input.actionPressed) {
      const found = resolveAnomaly(anomaly, game.sector, game.rng);
      game.data += found.data || 0;
      game.salvage += found.salvage || 0;
      if (found.fuel) game.ship.fuel = Math.min(game.ship.fuelMax, game.ship.fuel + found.fuel);
      if (found.stormSoon) game.weather.stormIn = Math.min(game.weather.stormIn, 9);
      audio.discovery();
      spawnBurst(game.particles, anomaly.x, anomaly.y, 340, 36);
      spawnPulse(game.particles, anomaly.x, anomaly.y, 340, 16);
      showToast(hud, 'ANOMALY RESOLVED', found.title, found.body);
      logEntry(hud, '<b>' + found.title + '</b> — ' + found.body, 'good', clockText());
      if (contractMetByAnomaly(game.contract)) completeContract('The anomaly report is filed.');
    }
  } else if (surveyTarget) {
    showPrompt(hud, game.survey.stalled ? 'Too fast to survey — bleed speed inside the ring' : 'Surveying ' + surveyTarget.name + '… hold the ring');
  } else {
    showPrompt(hud, hint ? '<span class="tut">FIRST FLIGHT</span> ' + hint : null);
  }

  stepParticles(game.particles, dt);
  game.shake = Math.max(0, game.shake - dt * 26);
  updateCamera(game.cam, game.ship, canvas.width, canvas.height, dt);

  if (game.charted >= game.goal && Math.hypot(game.sector.beacon.x - game.ship.x, game.sector.beacon.y - game.ship.y) < 130) {
    endCharter(true, 'The beacon sings you home', game.goal + ' worlds charted and the Heart Beacon lit. The charter office will pay in full — and ask, politely, how you made the rim look easy.');
    return;
  }
  if (game.ship.hull <= 0) {
    endCharter(false, 'The hull gives up', 'Somewhere between the rocks and the radiation, the ship came apart. The charts you sent home still count for something.');
    return;
  }
  if (game.timeLeft <= 0) {
    if (game.charted >= game.goal) endCharter(false, 'So close the beacon could see you', game.goal + ' worlds charted, but the charter clock died on the final leg. The sector keeps your charts; the bonus keeps itself.');
    else endCharter(false, 'The charter expires', Math.round(game.charter.seconds / 60) + ' minutes gone and ' + game.charted + ' worlds charted. The next cartographer inherits your map — and your warnings about the rim.');
    return;
  }
  if (game.charted >= game.goal) refreshObjective();
  updateHud(hud, game);
}

// ---- screenshot staging: real renders of this same code, posed mid-charter ----
function stageShot(kind) {
  const g = game;
  // Charts n worlds in a chosen order, so the constellation lines in the
  // frame tell the story: preferred worlds first, then the nearest others.
  const chartSome = (n, preferred = [], exclude = []) => {
    const chosen = [];
    for (const p of preferred) if (p && chosen.length < n && !chosen.includes(p)) chosen.push(p);
    const rest = g.sector.planets.filter((p) => !chosen.includes(p) && !exclude.includes(p))
      .sort((a, b) => Math.hypot(a.x - g.ship.x, a.y - g.ship.y) - Math.hypot(b.x - g.ship.x, b.y - g.ship.y));
    for (const p of rest) { if (chosen.length >= n) break; chosen.push(p); }
    for (const p of chosen) { p.charted = true; p.known = true; g.chart.order.push(p); }
    g.charted = chosen.length;
    return chosen;
  };
  const place = (p, x, y, radius) => { p.x = x; p.y = y; if (radius) p.radius = radius; p.known = true; return p; };
  const spare = (exclude) => g.sector.planets.find((p) => !exclude.includes(p) && !p.charted);
  const seedLog = (entries) => { for (const [html, kind] of [...entries].reverse()) logEntry(hud, html, kind, formatClock(g.timeLeft)); };
  const pin = (x, y, vx, vy, angle) => {
    g.ship.x = x; g.ship.y = y; g.ship.vx = vx; g.ship.vy = vy; g.ship.angle = angle;
    g.shotPin = { x, y, vx, vy, angle, fuel: g.ship.fuel, hull: g.ship.hull };
  };

  if (kind === 'cover') {
    const hero = g.sector.planets.find((p) => p.rings && p.richness > 1.2) || g.sector.planets[3];
    hero.known = true; hero.hint = 'rich'; hero.radius = 114; hero.rings = true; hero.moons = 3;
    // Compose the frame: four charted worlds complete The Lantern across it,
    // the next target waits at the right, a station below the toast's reach.
    const used = [hero];
    const velara = place(spare(used), hero.x - 320, hero.y + 255, 42); used.push(velara);
    const midWorld = place(spare(used), hero.x + 150, hero.y + 320, 36); used.push(midWorld);
    const farStar = place(spare(used), hero.x - 300, hero.y - 172, 34); used.push(farStar);
    const neighbour = place(spare(used), hero.x + 425, hero.y + 30, 46); neighbour.richness = 1.8; neighbour.hint = 'rich'; used.push(neighbour);
    const station = g.sector.stations[0];
    station.x = hero.x - 90; station.y = hero.y + 395; station.known = true;
    g.ship.fuel = 64; g.ship.hull = 88;
    pin(hero.x + 215, hero.y + 70, 150, -24, -0.16);
    g.data = 452; g.salvage = 86; g.isotopes = 3; g.timeLeft = 312;
    chartSome(4, [farStar, velara, midWorld, hero]);
    g.shotHero = hero;
    fireScan(g.scanner, g.ship, g.sector);
    g.scanner.pingAge = 0.5;
    g.ship.thrusting = true; g.ship.boosting = true;
    for (let i = 0; i < 44; i++) spawnExhaust(g.particles, g.ship, 0.05);
    g.comet.spawned = true; g.comet.active = true;
    g.comet.x = hero.x - 240; g.comet.y = hero.y + 190;
    g.comet.vx = 40; g.comet.vy = -24;
    g.marker = { x: neighbour.x, y: neighbour.y };
    seedLog([
      ['<b>Constellation complete:</b> The Lantern (+40 data). Triangulation marks <b>' + neighbour.name + '</b> rich, to the east.', 'good'],
      ['<b>' + hero.name + '</b> charted (+128 data, +22 salvage). Crystal forests ring when the wind turns.', 'good'],
      ['Signal triangulation reveals a derelict to the north-east. Marked.', ''],
      ['<b>Velara</b> charted (+74 data, +18 salvage). The forests lean toward sunrise.', 'good'],
      ['Opening scan resolves 6 contacts. The rim pays best.', ''],
    ]);
    showToast(hud, 'CONSTELLATION COMPLETE · 4 OF 12', hero.name + ', the Lantern', 'Crystal world — forests that ring when the wind turns. +128 data · +22 salvage. Constellation The Lantern complete (+40 data) — its lines triangulate ' + neighbour.name + ', rich and east.', 60000);
    g.contract = { type: 'isotopes', station: station.name, need: 2, title: 'Isotope delivery', desc: 'Bring 2 stable isotopes to any station.', data: 70, salvage: 25 };
    setObjective(hud, 'Chart 8 more worlds, then reach the Heart Beacon. The far rim pays best. Constellation The Kestrel: 0/4 stars. Contract ready: deliver 2 isotopes at any station (+70 data, +25 salvage).');
  } else if (kind === 'survey') {
    const hero = g.sector.planets.find((p) => p.kind === 'crystal') || g.sector.planets[5];
    hero.known = true; hero.hint = 'rich'; hero.radius = 68; hero.moons = 2;
    // Fill the frame: two finished constellations behind, the ninth world
    // under the beam, an anomaly waiting below.
    const used = [hero];
    const west = place(spare(used), hero.x - 450, hero.y - 170, 40); used.push(west);
    const south = place(spare(used), hero.x - 330, hero.y + 275, 34); used.push(south);
    const north = place(spare(used), hero.x + 120, hero.y - 238, 30); north.hint = 'rich'; used.push(north);
    const east = place(spare(used), hero.x + 210, hero.y + 300, 38); used.push(east);
    const anomaly = g.sector.anomalies[0];
    anomaly.x = hero.x + 40; anomaly.y = hero.y + 352; anomaly.known = true;
    g.ship.fuel = 47; g.ship.hull = 76;
    pin(hero.x - hero.radius - 95, hero.y + 26, 30, 6, 0.12);
    g.data = 688; g.salvage = 54; g.isotopes = 5; g.timeLeft = 204;
    chartSome(8, [west, south, east, north], [hero]);
    g.survey.target = hero; g.survey.progress = 0.66; g.survey.stalled = false;
    seedLog([
      ['Holding the survey ring at <b>' + hero.name + '</b> — crystal forests chiming through the hull.', ''],
      ['<b>Constellation complete:</b> The Kestrel (+40 data). One figure left: The Sextant.', 'good'],
      ['<b>Threnis</b> charted (+96 data). A buried ocean knocks under the ice.', 'good'],
      ['Wideband scanner fitted at Lantern Depot. The dark gives up secrets sooner.', 'good'],
      ['Asteroid strike — hull at 76. Slow down in the fields.', 'warn'],
    ]);
    showPrompt(hud, 'Surveying ' + hero.name + '… hold the ring');
    setObjective(hud, 'Chart 4 more worlds, then reach the Heart Beacon. The far rim pays best. Constellation The Sextant: 0/4 stars.');
  } else if (kind === 'dock') {
    const station = g.sector.stations[0];
    station.known = true;
    // A charted world and its constellation lines stay visible beside the
    // dock panel: the route you flew, and the one you are about to buy.
    const used = [];
    const west = place(spare(used), station.x - 470, station.y - 60, 48); west.rings = true; used.push(west);
    const south = place(spare(used), station.x - 300, station.y + 320, 34); used.push(south);
    const north = place(spare(used), station.x - 520, station.y - 212, 30); used.push(north);
    g.ship.x = station.x + 70; g.ship.y = station.y + 30;
    g.ship.fuel = 38; g.ship.hull = 64;
    g.data = 530; g.salvage = 132; g.isotopes = 4; g.timeLeft = 268;
    g.ship.upgrades.tank = 1; g.ship.upgrades.scanner = 1;
    chartSome(7, [north, west, south]);
    seedLog([
      ['Docked at <b>' + station.name + '</b>. Rim salvage spends well here.', 'good'],
      ['<b>Draune</b> charted (+141 data, +26 salvage). Glass dunes, buried cities.', 'good'],
      ['Radiation weather crossed — shielding would have argued back.', 'warn'],
    ]);
    g.contract = { type: 'isotopes', station: station.name, need: 2, title: 'Isotope delivery', desc: 'Bring 2 stable isotopes to any station. The charter office pays for clean cores.', data: 70, salvage: 25 };
    setObjective(hud, 'Chart 5 more worlds, then reach the Heart Beacon. Constellation The Kestrel: 3/4 stars — one more world completes it.');
    openDock(station);
  } else if (kind === 'rim') {
    const field = g.sector.fields[0];
    g.ship.fuel = 29; g.ship.hull = 54;
    pin(field.x - 55, field.y + 25, 150, -70, -0.42);
    g.ship.upgrades.shield = 1;
    g.data = 940; g.salvage = 61; g.isotopes = 7; g.timeLeft = 96;
    // Eleven stars drawn, the twelfth in reach, and the beacon itself in
    // frame: the whole charter in one picture.
    const used = [];
    const rimWorld = place(spare(used), g.ship.x - 430, g.ship.y - 150, 58);
    rimWorld.danger = true; rimWorld.hint = 'danger'; used.push(rimWorld);
    const starA = place(spare(used), g.ship.x - 390, g.ship.y + 250, 36); used.push(starA);
    const starB = place(spare(used), g.ship.x - 120, g.ship.y + 268, 30); used.push(starB);
    const starC = place(spare(used), g.ship.x + 230, g.ship.y + 238, 34); used.push(starC);
    chartSome(11, [starA, starB, starC], [rimWorld]);
    const anomaly = g.sector.anomalies[0];
    anomaly.known = true;
    anomaly.x = g.ship.x + 120; anomaly.y = g.ship.y + 215;
    g.sector.beacon.x = g.ship.x + 250; g.sector.beacon.y = g.ship.y - 40;
    g.sector.beacon.known = true;
    g.weather.stormLeft = 9; g.weather.pushAngle = 2.4;
    fireScan(g.scanner, g.ship, g.sector);
    g.scanner.pingAge = 0.15;
    seedLog([
      ['<b>Eleven worlds charted.</b> One more completes The Sextant and wakes the Heart Beacon.', 'good'],
      ['Solar storm in progress — short burns, steady hand.', 'warn'],
      ['Anomaly resolved: a derelict survey ship, her charts intact (+48 salvage).', 'good'],
      ['Hull at 54. The rim bites, but it pays.', 'warn'],
    ]);
    showToast(hud, 'SOLAR WEATHER', 'Storm front on the rim', 'Charged wind is shoving the ship sideways. One more world completes The Sextant and wakes the beacon.', 60000);
    g.flowOn = true; g.streak = 4;
    setObjective(hud, 'Chart 1 more world, then reach the Heart Beacon. Constellation The Sextant: 3/4 stars. Watch your fuel. Flow active: +15% data until you dock.');
  } else if (kind === 'end') {
    // The charter, completed: twelve worlds in the atlas, three figures
    // drawn, the beacon lit behind the card.
    g.ship.fuel = 41; g.ship.hull = 72;
    g.data = 1186; g.salvage = 96; g.isotopes = 6; g.timeLeft = 87;
    const chosen = chartSome(12);
    const earned = [74, 96, 88, 128, 102, 141, 79, 116, 93, 134, 108, 152];
    const figures = ['The Lantern', 'The Kestrel', 'The Sextant'];
    chosen.forEach((p, i) => { p.dataEarned = earned[i]; p.figureName = figures[Math.floor(i / 4)]; });
    g.sector.beacon.known = true;
    pin(g.sector.beacon.x + 400, g.sector.beacon.y + 60, -60, -20, -2.84);
    seedLog([
      ['<b>The Heart Beacon answers.</b> 12 worlds charted; the beacon is marked. Come home.', 'good'],
      ['<b>Constellation complete:</b> The Sextant (+40 data). The chart is whole.', 'good'],
    ]);
    setObjective(hud, 'Reach the Heart Beacon — 400 away. Watch your fuel.');
    endCharter(true, 'The beacon sings you home', '12 worlds charted and the Heart Beacon lit. The charter office will pay in full — and ask, politely, how you made the rim look easy.');
  }
  updateHud(hud, g);
}

// ---- wiring ----
// Charter picker: three clocks, three quotas, three different routes home.
const charterButtons = document.querySelectorAll('.charter-btn');
function pickCharter(id) {
  selectedCharter = CHARTERS.find((c) => c.id === id) || CHARTERS[1];
  charterButtons.forEach((b) => b.classList.toggle('selected', b.dataset.charter === selectedCharter.id));
  document.getElementById('card-lede').textContent =
    'Your charter lasts ' + Math.round(selectedCharter.seconds / 60) + ' minutes. Burn fuel wisely, ride the gravity of worlds you pass, scan the dark for what it hides, and chart ' + selectedCharter.goal + ' planets before the Heart Beacon goes dark.';
  newGame(currentSeed, selectedCharter);
}
charterButtons.forEach((b) => b.addEventListener('click', () => { if (game.state === 'title') pickCharter(b.dataset.charter); }));

document.getElementById('btn-start').addEventListener('click', () => { if (game.state === 'title') startCharter(); });
document.getElementById('btn-undock').addEventListener('click', closeDock);
function backToTitle() {
  document.getElementById('overlay-end').classList.add('hidden');
  document.getElementById('overlay-title').classList.remove('hidden');
  currentSeed = (Math.random() * 1e9) | 0;
  showSeedLabel();
  refreshBestLabels();
  newGame(currentSeed, selectedCharter);
}

// The sector's seed, shown on the title card: same seed, same sector —
// and one shared sector a day for everyone who flies Today's.
function showSeedLabel() {
  document.getElementById('seed-label').textContent = 'Sector Kestrel-9 · seed ' + currentSeed;
}
document.getElementById('btn-daily').addEventListener('click', () => {
  if (game.state !== 'title') return;
  const now = new Date();
  currentSeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  showSeedLabel();
  newGame(currentSeed, selectedCharter);
});
document.getElementById('btn-restart').addEventListener('click', backToTitle);
document.getElementById('btn-resume').addEventListener('click', () => togglePause(false));
document.getElementById('btn-scan').addEventListener('click', () => { input.scanPressed = true; });
document.getElementById('minimap').addEventListener('click', (e) => {
  if (!game || game.state !== 'playing') return;
  const rect = e.target.getBoundingClientRect();
  game.marker = {
    x: ((e.clientX - rect.left) / rect.width) * WORLD.width,
    y: ((e.clientY - rect.top) / rect.height) * WORLD.height,
  };
});
document.getElementById('btn-sound').addEventListener('click', (e) => { e.target.textContent = audio.toggle() ? 'SOUND ON' : 'SOUND OFF'; });

function togglePause(on) {
  if (on && game.state === 'playing') { game.state = 'paused'; document.getElementById('overlay-pause').classList.remove('hidden'); audio.thrust(false); }
  else if (!on && game.state === 'paused') { game.state = 'playing'; document.getElementById('overlay-pause').classList.add('hidden'); }
}

refreshBestLabels();
showSeedLabel();
newGame(currentSeed);
if (shotMode) {
  game.tutorial.step = 'done';
  game.state = 'playing';
  document.getElementById('overlay-title').classList.add('hidden');
  stageShot(shotMode);
  updateCamera(game.cam, game.ship, canvas.width, canvas.height, 1);
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // a first frame can predate `last`; never step backwards
  last = now;

  if (input.pausePressed) togglePause(game.state === 'playing');
  if (input.restartPressed && game.state === 'ended') backToTitle();
  if (game.state === 'title' && input.actionPressed) startCharter();
  if (game.state === 'docked' && input.actionPressed) { closeDock(); input.actionPressed = false; game.undockGrace = game.time + 0.6; }

  if (game.state === 'playing') stepGame(dt);
  else if (game.state === 'title') {
    game.time += dt;
    game.ship.angle += dt * 0.15;
    updateCamera(game.cam, game.ship, canvas.width, canvas.height, dt);
    stepParticles(game.particles, dt);
  } else if (game.state === 'docked' || game.state === 'ended') {
    game.time += dt;
    stepParticles(game.particles, dt);
  }

  if (shotMode && game.state === 'playing') {
    // Keep the staged frame alive and composed: hold the ship on its mark
    // with engines lit, survey sparks flying and a fresh ping rolling out.
    if (game.shotPin) {
      const p = game.shotPin;
      game.ship.x = p.x; game.ship.y = p.y;
      game.ship.vx = p.vx; game.ship.vy = p.vy;
      game.ship.angle = p.angle;
      game.ship.fuel = p.fuel; game.ship.hull = p.hull;
      game.ship.thrusting = true;
      game.ship.thrustAngle = p.angle;
      spawnExhaust(game.particles, game.ship, dt);
      updateCamera(game.cam, game.ship, canvas.width, canvas.height, 1);
    }
    if (shotMode === 'cover' && game.scanner.pingAge > 0.55) { game.scanner.cooldown = 0; fireScan(game.scanner, game.ship, game.sector); game.scanner.pingAge = 0.12; }
    if (shotMode === 'cover' && game.shotHero) game.shotHero.flashAt = game.time - 0.3;
    if (shotMode === 'rim') spawnBurst(game.particles, game.ship.x + 24, game.ship.y - 8, 30, 2);
    if (shotMode === 'survey' && game.survey.target) {
      game.survey.progress = 0.66; game.survey.stalled = false;
      game.survey.frozen = true;
      game.survey.sweetAngle = Math.atan2(game.ship.y - game.survey.target.y, game.ship.x - game.survey.target.x);
      game.survey.aligned = true;
      game.survey.totalTime = 2.2; game.survey.alignTime = 2.0;
      game.scanner.pingAge = 0.42; game.scanner.pingX = game.ship.x; game.scanner.pingY = game.ship.y;
      showPrompt(hud, 'Hold the gold line — a PERFECT survey pays bonus data');
      spawnSurveySparks(game.particles, game.ship, game.survey.target);
    }
  }

  if (shotMode === 'end') {
    const pulseTick = Math.floor(game.time * 1.6);
    if (pulseTick !== game._pulseTick) {
      game._pulseTick = pulseTick;
      spawnPulse(game.particles, game.sector.beacon.x, game.sector.beacon.y, 45, 300);
      spawnBurst(game.particles, game.sector.beacon.x, game.sector.beacon.y, 45, 10);
    }
  }
  drawScene(ctx, game, canvas.width, canvas.height);
  drawMinimap(minimapCtx, game);
  consumePresses(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
