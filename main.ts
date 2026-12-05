// main.ts — hands Starlight Cartographer in. The game is the game/ folder
// beside this file: plain static files a desktop browser loads offline.
// This program copies game/ and screenshots/ to the output directory and
// writes dossier.json with the vendored make.fun library, so the judge's
// view of the entry is built from exactly the files in this repository.
//
// Run it locally the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: at most 4 screenshots of 256 KiB, the
// game tree inside 993 entries and 48 MiB, paths inside 1000 bytes, and a
// 160 KiB dossier text budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log('dossier.json written (' + dossier.length + ' bytes): game/ and screenshots/ handed in.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('The dossier builder refused this entry: ' + err.message);
    console.error('Fix the named file, then run again — the grader keeps its own run\'s output, so this local run is where refusals are read.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
