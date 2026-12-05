// contracts.js — station work orders. A contract turns "fly somewhere" into
// "fly there, for this": deliver isotopes, chart a rim world, read a crystal
// forest, crack an anomaly. Rewards land in data and salvage, so a contract
// can bend a route without breaking the charter's main goal.

import { CONTRACTS } from './config.js';
import { pick } from './random.js';
import { WORLD_KINDS } from './sector.js';

const KINDS_WANTED = ['crystal', 'ember', 'ocean', 'frost'];

export function offerContract(station, sector, rng) {
  const types = ['isotopes', 'rim', 'kind', 'anomaly', 'rich'];
  const type = pick(rng, types);
  const pay = CONTRACTS[type];
  if (type === 'isotopes') {
    return {
      type, station: station.name, need: pay.need,
      title: 'Isotope delivery',
      desc: 'Bring ' + pay.need + ' stable isotopes to any station. The charter office pays for clean cores.',
      data: pay.data, salvage: pay.salvage,
    };
  }
  if (type === 'rim') {
    return {
      type, station: station.name,
      title: 'Rim survey',
      desc: 'Chart any world in the far rim. Nobody else wants the trip; that is why it pays.',
      data: pay.data, salvage: pay.salvage,
    };
  }
  if (type === 'kind') {
    const kind = pick(rng, KINDS_WANTED);
    return {
      type, station: station.name, kind,
      title: WORLD_KINDS[kind].label + ' wanted',
      desc: 'Chart a ' + WORLD_KINDS[kind].label.toLowerCase() + ' and bring back the readings.',
      data: pay.data, salvage: pay.salvage,
    };
  }
  if (type === 'anomaly') {
    return {
      type, station: station.name,
      title: 'Anomaly investigation',
      desc: 'Resolve any anomaly and report what it was. Curiosity, invoiced.',
      data: pay.data, salvage: pay.salvage,
    };
  }
  return {
    type, station: station.name,
    title: 'Rich-world claim',
    desc: 'Chart a world your scanner calls rich. First claim, first paid.',
    data: pay.data, salvage: pay.salvage,
  };
}

// Returns true when a discovery completes the contract.
export function contractMetByDiscovery(contract, planet) {
  if (!contract) return false;
  if (contract.type === 'rim') return planet.ring === 'rim';
  if (contract.type === 'kind') return planet.kind === contract.kind;
  if (contract.type === 'rich') return planet.richness >= 1.35;
  return false;
}

export function contractMetByAnomaly(contract) {
  return !!contract && contract.type === 'anomaly';
}

export function contractDeliverable(contract, game) {
  return !!contract && contract.type === 'isotopes' && game.isotopes >= contract.need;
}

// Where the contract wants you next, for the edge marker and the minimap:
// the nearest known world (or station, or anomaly) that would settle it.
export function contractTarget(contract, game) {
  if (!contract) return null;
  const { sector, ship } = game;
  const nearest = (items) => items
    .slice()
    .sort((a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y))[0] || null;
  if (contract.type === 'isotopes') {
    if (!contractDeliverable(contract, game)) return null;
    const s = nearest(sector.stations.filter((x) => x.known));
    return s ? { x: s.x, y: s.y, label: 'DELIVER · ' + s.name } : null;
  }
  if (contract.type === 'anomaly') {
    const a = nearest(sector.anomalies.filter((x) => x.known && !x.resolved));
    return a ? { x: a.x, y: a.y, label: 'CONTRACT · ANOMALY' } : null;
  }
  const worlds = sector.planets.filter((p) => p.known && !p.charted &&
    (contract.type === 'rim' ? p.ring === 'rim'
      : contract.type === 'kind' ? p.kind === contract.kind
      : p.richness >= 1.35));
  const p = nearest(worlds);
  return p ? { x: p.x, y: p.y, label: 'CONTRACT · ' + p.name } : null;
}

export function contractLine(contract, game) {
  if (!contract) return '';
  const pay = ' (+' + contract.data + ' data, +' + contract.salvage + ' salvage)';
  if (contract.type === 'isotopes') {
    return contractDeliverable(contract, game)
      ? 'Contract ready: deliver ' + contract.need + ' isotopes at any station' + pay + '.'
      : 'Contract: carry ' + contract.need + ' isotopes to a station — you hold ' + game.isotopes + pay + '.';
  }
  return 'Contract: ' + contract.desc + pay;
}
