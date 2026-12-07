# space-exploration

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/juzi-builds/space-exploration/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/juzi-builds/space-exploration/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starlight Cartographer** — a space exploration game for the desktop browser. Pick your charter — Sprint Survey (5 minutes, 8 worlds), the Standard Charter (8 minutes, 12 worlds) or the Grand Tour (12 minutes, 16 worlds) — then burn fuel only when you thrust, ride planetary gravity for free speed, scan the dark to turn it into decisions, hold survey rings to chart your quota of worlds — chase the gold perfect line around each ring to chart faster and earn PERFECT-survey bonus data — spend salvage at stations on range and shielding, and reach the Heart Beacon before the clock dies. When the charter ends, your atlas lists every world you found, the constellations they drew, and exactly where your score came from — and the charter office grades the survey S, A, B, C or D, with your best score per charter kept on the title screen to beat. First-time cartographers are coached through their first flight step by step, and Today's Sector gives everyone the same daily sector to compare charts on. The far rim pays best and bites hardest — asteroid fields, radiation weather and solar storms included. Once a charter a comet crosses the sector and will not wait: catch it and hold station beside it for isotopes no planet sells. Every discovery lands in the ship's log, and many rewrite where you fly next.

What a world is made of decides what its survey is worth: crystal worlds pay bonus data, ocean worlds give up salvage, ember worlds are isotope-rich but singe an unshielded hull, frost worlds reveal secrets more often, and dangerous worlds take longer to chart and pay extra for nerve. Stations post contracts — deliver isotopes, chart a rim world, crack an anomaly — that bend your route for bonus pay. Chart three worlds without docking and the Cartographer's Flow pays +15% data until you dock: push one more world, or play safe? And the chart itself is drawn across the dark: every four charted worlds complete a named constellation — The Lantern, The Kestrel, The Sextant, The Compass — paying bonus data and triangulating one more hidden world, so the order you choose your worlds in bends every route that follows.

## Systems

- **Three charters** — Sprint Survey (5:00 · 8 worlds), Standard (8:00 · 12), Grand Tour (12:00 · 16), each with S–D grades and persistent best scores
- **Perfect-line surveys** — chase the gold arc around each survey ring: 1.6× speed on the line, PERFECT charts pay +15% data
- **Constellation chart lines** — every 4 charted worlds complete a named figure (The Lantern, The Kestrel, The Sextant, The Compass), +40 data and a triangulated hidden world
- **Cartographer's Flow** — chart 3 worlds without docking for +15% data until you dock: push on, or play safe?
- **Station contracts & upgrades** — isotope deliveries, rim surveys, tank/scanner/shield/engine refits
- **A comet that will not wait** — once a charter it crosses the sector; hold station beside it for isotopes no planet sells
- **Hazards with teeth** — asteroid fields, radiation nebulae, solar storms with visible wind, gravity slingshots, rescue tow when stranded
- **First-flight tutorial, Today's Sector daily seed, and an atlas end screen** listing every world you found

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: WASD/arrows thrust, SHIFT boost, SPACE scanner ping, hold the ring to survey, E dock/investigate, click (or minimap click) sets a course marker, P pauses.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
