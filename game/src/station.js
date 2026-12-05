// station.js — docking and spending salvage. A station turns a lucky rim
// run into range, shielding and speed, which turns the next rim run safer:
// the loop that makes going further worth it.

import { UPGRADES } from './config.js';
import { SHIP } from './config.js';

export function stationCandidate(ship, sector) {
  for (const s of sector.stations) {
    if (Math.hypot(s.x - ship.x, s.y - ship.y) < 130) return s;
  }
  return null;
}

export function upgradeLevel(ship, id) {
  return ship.upgrades[id] || 0;
}

export function canBuy(ship, salvage, def) {
  if (def.id === 'refuel') return salvage >= def.cost && ship.fuel < ship.fuelMax - 1;
  if (def.id === 'repair') return salvage >= def.cost && ship.hull < ship.hullMax - 1;
  return salvage >= def.cost && upgradeLevel(ship, def.id) < def.max;
}

export function buyUpgrade(ship, def) {
  if (def.id === 'refuel') { ship.fuel = ship.fuelMax; return 'Tanks full. The dockmaster salutes your route planning.'; }
  if (def.id === 'repair') { ship.hull = ship.hullMax; return 'Hull patched and pressure-tested. She flies like new.'; }
  ship.upgrades[def.id] = upgradeLevel(ship, def.id) + 1;
  if (def.id === 'tank') { ship.fuelMax += 40; ship.fuel += 40; return 'Auxiliary tank fitted and filled. The rim just got closer.'; }
  if (def.id === 'scanner') return 'Wideband array calibrated. The dark gives up its secrets sooner.';
  if (def.id === 'shield') return 'Ablative plates bonded. Rocks and radiation will argue less.';
  if (def.id === 'engine') return 'Ion trim tuned. Same thirst, more push.';
  return 'Fitted.';
}

export function dockCatalogue() { return UPGRADES; }

export function refuelCost() { return UPGRADES.find((u) => u.id === 'refuel').cost; }
export function baseFuelMax() { return SHIP.fuelMax; }
