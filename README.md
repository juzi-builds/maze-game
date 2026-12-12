# maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/juzi-builds/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/juzi-builds/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Juzi and the Lantern Maze — 12 mazes, 5 weaves, keys, bombs,
gargoyles, and one cold-lit way out.** Juzi, a silver-grey lantern cat
in a little gold crown, crosses twelve stone mazes to the cyan EXIT
gate. Every run is timed and step-counted, the parchment map fills in
as you explore, a golden thread remembers everywhere you have walked,
and wrong turns cost time, lantern oil and stars.

## Systems

- **A signature heroine** — Juzi the Lantern Cat: silver-grey long fur,
  green eyes, pink nose, white chest, red cape, gold crown with a red
  gem, and a swinging lantern whose glow is your sight radius. Her name
  plate never leaves the screen.
- **Growing-tree maze weave** — one generator, one difficulty knob:
  extending the newest cell weaves long river corridors (recursive
  backtracker), extending a random cell weaves branchy thickets (Prim),
  and the mix slides from 90/10 to 52/48 across the twelve levels.
- **Braiding** — a growing share of dead ends (0% → 45%) is opened into
  loops, but only where the loop is long, so escape routes are real and
  wall-following stops working.
- **Distance-field level design** — the exit is the farthest cell by
  corridor; locked doors sit on the solution path and their golden keys
  hide in near-side dead ends with a measured detour; gems, oil and
  flares reward the dead ends worth taking. Candidate mazes are scored
  on solution length, dead-end and junction density and resampled.
- **Tools that change the route** — keys and locked doors, bombs that
  crack shortcut walls open (gargoyles can use them too), chalk paw
  marks, flares that fill the map, twin portals, and a dash.
- **Stone gargoyles** — winged patrols with red dashed routes you can
  plan around; get close and one hunts you downhill on your own
  distance field. Caught means +5 seconds and back to the last junction.
- **Lantern oil and darkness** — later mazes are dark, the light radius
  shrinks as oil burns, and oil flasks hide in dead ends.
- **Three layers of sight** — unknown silhouette, remembered stone,
  lantern-lit floor; the exit is the only cold cyan light in a warm
  golden world, with a light pillar, pulsing ring and EXIT plate.
- **Timed, counted, starred runs** — clock, step counter, map percentage,
  par time and par steps, three-star ratings, level select with saved
  progress, spike traps with a visible rhythm, synthesized sound
  (footsteps, keys, doors, bombs, gargoyle heartbeat, exit chord).

## How to play

Open `game/index.html` in a desktop browser, or serve the folder with
`node serve.ts` and visit http://localhost:8080. Move with WASD or arrow
keys (turns buffer like a classic maze game), or click any mapped
corridor and Juzi pads there. Q drops a chalk paw, F lights a flare,
B bombs a cracked wall beside you, Shift dashes, P pauses, R restarts,
M returns to the menu. Reach the EXIT gate; grab gems and keys on the
way, mind the gargoyles, and do not let the lantern die.

## Layout

- `game/index.html` — the page; everything loads from `game/`, offline.
- `game/src/config.js` — the twelve-level table and palettes.
- `game/src/maze-gen.js` — growing-tree generation and braiding.
- `game/src/pathfind.js` — BFS distance fields, paths, downhill hunting.
- `game/src/world.js` — level building, placement, run state.
- `game/src/render.js` — maze, Juzi, gargoyles, HUD, filling map, panels.
- `game/src/input.js` — buffered keyboard turns and mouse walking.
- `game/src/audio.js` — synthesized sound, no audio files.
- `game/src/shots.js` — deterministic screenshot staging.
- `game/src/main.js` — the loop and the rules.
- `main.ts` — hands `game/` and `screenshots/` in with a dossier.
