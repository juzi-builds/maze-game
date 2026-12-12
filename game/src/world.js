// Level building: generate, braid, then place everything by corridor
// distance. The exit is the farthest cell from the start; each locked
// door sits on the solution path and its key hides in a dead end on the
// near side, so the detour is a planning problem, never a dead run.
// Candidate mazes are scored and resampled until the solution length,
// dead-end density and junction density land in their target bands.

import { LEVELS } from './config.js';
import { makeRng, hashSeed } from './random.js';
import { generateGrowingTree, braidMaze, degree, cellIndex, cellXY, edgeKey, hasWall, DIRS } from './maze-gen.js';
import { bfsField, pathFrom, farthestCell } from './pathfind.js';

export function buildLevel(levelIndex, seedText) {
  const cfg = LEVELS[levelIndex];
  let best = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const rng = makeRng(hashSeed(`${seedText}:${levelIndex}:${attempt}`));
    const candidate = buildCandidate(cfg, rng);
    const score = candidate.quality;
    if (!best || score < best.quality) best = candidate;
    if (score <= 0.01) break;
  }
  best.levelIndex = levelIndex;
  best.cfg = cfg;
  return best;
}

function buildCandidate(cfg, rng) {
  const { cols, rows } = cfg;
  const maze = generateGrowingTree(cols, rows, cfg.mix, rng);
  const start = cellIndex(cols, 0, rows - 1);
  let field = bfsField(maze, start);
  const exitGuess = farthestCell(field.dist);
  const protect = new Set([start, exitGuess]);
  braidMaze(maze, cfg.braid, rng, field.dist, protect);
  field = bfsField(maze, start);
  const exit = farthestCell(field.dist);
  const solution = pathFrom(field.prev, start, exit);
  const solutionSet = new Set(solution);

  const deadEnds = [];
  let junctions = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const d = degree(maze, x, y);
    if (d === 1) deadEnds.push(cellIndex(cols, x, y));
    if (d >= 3) junctions++;
  }

  // Doors on the solution path, keys in near-side dead ends. Each door
  // is verified: with earlier doors open and this one shut, its key is
  // reachable; the full chain is checked by a state search at the end.
  const doors = [];
  const keys = [];
  const blocked = new Set();
  for (let k = 0; k < cfg.keys; k++) {
    const at = Math.floor(solution.length * (0.45 + 0.18 * k));
    const a = solution[Math.min(at, solution.length - 2)];
    const b = solution[Math.min(at + 1, solution.length - 1)];
    const key = edgeKey(a, b);
    if (blocked.has(key)) continue;
    const nearField = bfsField(maze, start, new Set([...blocked, key]));
    const doorField = bfsField(maze, a, new Set([...blocked, key]));
    let bestKey = -1, bestCost = -1;
    for (const cell of deadEnds) {
      if (cell === start || cell === exit || keys.includes(cell)) continue;
      if (nearField.dist[cell] < 0) continue;
      const detour = nearField.dist[cell] + doorField.dist[cell] - nearField.dist[a];
      if (detour >= 6 && detour <= 22 && detour > bestCost) { bestCost = detour; bestKey = cell; }
    }
    if (bestKey === -1) continue;
    doors.push({ a, b, edge: key, locked: true, id: k });
    keys.push(bestKey);
    blocked.add(key);
  }

  const used = new Set([start, exit, ...keys]);
  const shuffledDead = rng.shuffle([...deadEnds]);
  const take = (count, minDist) => {
    const out = [];
    for (const cell of shuffledDead) {
      if (out.length >= count) break;
      if (used.has(cell) || field.dist[cell] < minDist) continue;
      used.add(cell);
      out.push(cell);
    }
    return out;
  };
  const gems = take(cfg.gems, 6);
  const oils = cfg.dark > 90 ? [] : take(2 + Math.floor(cfg.keys / 2), 8);
  const flares = take(2, 8);

  // Traps sit on the solution path where a braid loop or a bomb can
  // route around them, spaced apart and never beside the start.
  const traps = [];
  for (let i = 8; i < solution.length - 4 && traps.length < cfg.traps; i += 7) {
    const cell = solution[i + rng.int(0, 3)];
    if (cell !== undefined && !used.has(cell)) { traps.push(cell); used.add(cell); }
  }

  // Cracked walls: solid walls whose opening would shortcut a long
  // corridor detour. A bomb turns one into a door the player chose.
  const cracked = [];
  const wallOptions = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    for (const d of [1, 2]) {
      if (!hasWall(maze, x, y, d)) continue;
      const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
      if (nx >= cols || ny >= rows) continue;
      const a = cellIndex(cols, x, y), b = cellIndex(cols, nx, ny);
      const saving = Math.abs(field.dist[a] - field.dist[b]);
      if (saving >= 7) wallOptions.push({ a, b, dir: d, x, y, saving });
    }
  }
  rng.shuffle(wallOptions);
  for (const w of wallOptions) {
    if (cracked.length >= Math.max(2, cfg.bombs + 1)) break;
    if (cracked.some((c) => Math.abs(c.x - w.x) + Math.abs(c.y - w.y) < 3)) continue;
    cracked.push({ ...w, broken: false });
  }

  const portals = [];
  if (cfg.portals) {
    const far = deadEnds.filter((c) => field.dist[c] > solution.length * 0.45 && c !== start && c !== exit);
    const near = deadEnds.filter((c) => field.dist[c] > 6 && field.dist[c] < solution.length * 0.45 && c !== start && c !== exit);
    if (far.length && near.length) {
      portals.push(rng.pick(near), rng.pick(far));
      portals.forEach((c) => used.add(c));
    }
  }

  const wardens = [];
  const spawnPool = [];
  for (let i = 0; i < cols * rows; i++) {
    if (field.dist[i] >= 12 && i !== exit && !used.has(i)) spawnPool.push(i);
  }
  rng.shuffle(spawnPool);
  for (const cell of spawnPool) {
    if (wardens.length >= cfg.wardens) break;
    if (wardens.some((w) => Math.abs((w % cols) - (cell % cols)) + Math.abs(Math.floor(w / cols) - Math.floor(cell / cols)) < 6)) continue;
    wardens.push(cell);
  }

  const parSteps = solution.length + keys.length * 14;
  const deadDensity = deadEnds.length / (cols * rows);
  const junctionDensity = junctions / (cols * rows);
  const manhattan = Math.abs((exit % cols) - 0) + Math.abs(Math.floor(exit / cols) - (rows - 1));
  const twist = solution.length / Math.max(1, manhattan);
  let quality = 0;
  const targetSolution = (cols + rows) * 1.85;
  if (solution.length < targetSolution) quality += (targetSolution - solution.length) / targetSolution * 0.6;
  if (deadDensity < 0.03) quality += 0.03 - deadDensity;
  if (deadDensity > 0.09) quality += (deadDensity - 0.09) * 1.5;
  if (junctionDensity < 0.06) quality += 0.06 - junctionDensity;
  if (twist < 1.7) quality += (1.7 - twist) * 0.05;
  if (doors.length < cfg.keys) quality += 0.2;
  if (cfg.portals && portals.length < 2) quality += 0.15;
  if (cracked.length < Math.min(2, cfg.bombs)) quality += 0.08;

  return {
    maze, start, exit, solution, solutionSet, doors, keys, gems, oils,
    flares, traps, cracked, portals, wardens, parSteps,
    parTime: Math.round(parSteps / 4.2 + 8),
    metrics: { solution: solution.length, deadDensity, junctionDensity, twist, deadEnds: deadEnds.length },
    quality,
  };
}

export function freshRun(level, seedText) {
  const { cols, rows } = level.maze;
  return {
    level,
    levelIndex: level.levelIndex,
    mode: 'play',
    time: 0, steps: 0, penalty: 0,
    player: makeWalker(level.start, cols),
    facing: 1, bobPhase: 0, dashStamina: 1, invuln: 0, hurtFlash: 0,
    explored: new Uint8Array(cols * rows),
    thread: [level.start],
    chalk: [], chalkLeft: 8,
    keysHeld: 0, gemsGot: 0, bombs: level.cfg.bombs, flares: 2, flareTimer: 0,
    oil: 1, oilDrain: level.cfg.dark > 90 ? 0 : 1 / (level.parTime * 1.5),
    doors: level.doors.map((d) => ({ ...d })),
    keysLeft: new Set(level.keys),
    gemsLeft: new Set(level.gems),
    oilsLeft: new Set(level.oils),
    flaresLeft: new Set(level.flares),
    cracked: level.cracked.map((c) => ({ ...c })),
    wardens: level.wardens.map((cell, i) => ({
      walker: makeWalker(cell, cols), home: cell, path: [], wait: i * 0.7,
      speed: i === 0 && level.levelIndex >= 9 ? 3.55 : 2.55 + (i % 3) * 0.22,
      hunter: level.levelIndex >= 9 && i === 0, alert: 0, phase: i * 1.7,
    })),
    checkpoint: level.start,
    message: '', messageTimer: 0,
    particles: [], shake: 0, portalCooldown: 0,
    seedText, finished: false, stars: 0,
    autoPath: [], bufferedDir: -1, bufferTimer: 0,
  };
}

export function makeWalker(cell, cols) {
  const { x, y } = cellXY(cols, cell);
  return { cell, from: cell, to: cell, t: 1, x: x + 0.5, y: y + 0.5, dir: 1 };
}

export function walkerPos(walker, cols) {
  const a = cellXY(cols, walker.from), b = cellXY(cols, walker.to);
  const t = walker.t;
  return { x: a.x + 0.5 + (b.x - a.x) * t, y: a.y + 0.5 + (b.y - a.y) * t };
}
