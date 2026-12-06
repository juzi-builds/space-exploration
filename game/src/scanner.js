// scanner.js — the ping that answers. A scan rolls outward and turns the
// dark into decisions: rich worlds glow amber, poor ones stay dim, and
// dangerous ones warn you before you burn the fuel to reach them.

import { SCANNER } from './config.js';
import { scanRange } from './ship.js';

export function createScanner() {
  return { cooldown: 0, pingAge: Infinity, pingX: 0, pingY: 0, lastReveal: [] };
}

export function scannerReady(scanner) { return scanner.cooldown <= 0; }

export function fireScan(scanner, ship, sector) {
  if (!scannerReady(scanner)) return null;
  scanner.cooldown = SCANNER.cooldownSeconds;
  scanner.pingAge = 0;
  scanner.pingX = ship.x;
  scanner.pingY = ship.y;
  const range = scanRange(ship);
  const revealed = [];

  for (const p of sector.planets) {
    if (Math.hypot(p.x - ship.x, p.y - ship.y) > range) continue;
    if (!p.known) { p.known = true; revealed.push({ kind: 'planet', item: p }); }
    p.hint = p.danger ? 'danger' : p.richness >= 1.35 ? 'rich' : p.richness <= 0.75 ? 'poor' : 'fair';
  }
  for (const s of sector.stations) {
    if (Math.hypot(s.x - ship.x, s.y - ship.y) > range) continue;
    if (!s.known) { s.known = true; revealed.push({ kind: 'station', item: s }); }
  }
  for (const a of sector.anomalies) {
    if (Math.hypot(a.x - ship.x, a.y - ship.y) > range) continue;
    if (!a.known) { a.known = true; revealed.push({ kind: 'anomaly', item: a }); }
  }
  if (Math.hypot(sector.beacon.x - ship.x, sector.beacon.y - ship.y) <= range && !sector.beacon.known) {
    sector.beacon.known = true;
    revealed.push({ kind: 'beacon', item: sector.beacon });
  }
  scanner.lastReveal = revealed;
  return revealed;
}

export function stepScanner(scanner, dt) {
  scanner.cooldown = Math.max(0, scanner.cooldown - dt);
  scanner.pingAge += dt;
}

export function pingRadius(scanner, ship) {
  if (scanner.pingAge > SCANNER.pingSeconds) return null;
  return Math.max(0, (scanner.pingAge / SCANNER.pingSeconds) * scanRange(ship));
}
