// tutorial.js — first-flight coaching. A new cartographer is never left
// guessing: each step names the one thing to do next, and steps retire
// themselves the moment the pilot has done it. Veterans skip it entirely.

import { shipSpeed } from './ship.js';

const DONE_KEY = 'sc-tutorial-done';

export function createTutorial() {
  let done = false;
  try { done = localStorage.getItem(DONE_KEY) === '1'; } catch (e) { done = false; }
  return { step: done ? 'done' : 'fly', homeX: 0, homeY: 0 };
}

export function finishTutorial(tutorial) {
  tutorial.step = 'done';
  try { localStorage.setItem(DONE_KEY, '1'); } catch (e) { /* private mode: coach again next time */ }
}

// Advances the coaching step when the pilot has done what it asked, and
// returns the hint to show (or null when there is nothing to teach).
export function tutorialHint(game) {
  const t = game.tutorial;
  if (!t || t.step === 'done' || game.state !== 'playing') return null;
  const ship = game.ship;

  if (t.step === 'fly') {
    if (Math.hypot(ship.x - t.homeX, ship.y - t.homeY) > 350) t.step = 'approach';
    else return 'WASD to thrust — fuel burns only while you thrust, drifting is free. Head for a marked world.';
  }
  if (t.step === 'approach') {
    const near = game.sector.planets.some((p) => p.known && !p.charted &&
      Math.hypot(p.x - ship.x, p.y - ship.y) < p.radius + 220);
    if (near) t.step = 'survey';
    else return 'Close in on a marked world. Gold edge arrows always answer "where next?".';
  }
  if (t.step === 'survey') {
    if (game.survey && game.survey.target) t.coached = true;
    if (game.charted >= 1 && t.coached) t.step = 'spend';
    else return 'Ease into the survey ring, keep your speed low, and chase the gold arc — holding the perfect line surveys faster and pays bonus data.';
  }
  if (t.step === 'spend') {
    if (game.dockedOnce || game.charted >= 3) t.step = 'flow';
    else return 'Stations trade salvage for range, shielding and contracts. Dock with E when you pass one.';
  }
  if (t.step === 'flow') {
    if (game.flowOn || game.dockedOnce) { finishTutorial(t); return null; }
    return 'Chart three worlds without docking to wake the Cartographer\'s Flow: +15% data until you dock.';
  }
  return null;
}
