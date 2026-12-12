// Screenshot staging: deterministic mid-run moments, never menus alone.
// The cover is a run being won — thread behind, map half filled, key in
// paw, gargoyle in the corridor, cold exit light ahead, clock running.

import { buildLevel, freshRun, makeWalker } from './world.js';
import { cellXY } from './maze-gen.js';
import { bfsField, pathFrom } from './pathfind.js';

function revealAround(run, cell, radius) {
  const { cols, rows } = run.level.maze;
  const c = cellXY(cols, cell);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (Math.hypot(x - c.x, y - c.y) <= radius) run.explored[y * cols + x] = 1;
  }
}

function stageRun(levelIndex, seed, progress) {
  const level = buildLevel(levelIndex, `shot-${seed}`);
  const run = freshRun(level, `shot-${seed}`);
  let at = Math.floor(level.solution.length * progress);
  while (at > 6 && cellXY(level.maze.cols, level.solution[at]).y < 2) at--;
  const here = level.solution[at];
  run.thread = level.solution.slice(0, at + 1);
  run.player = makeWalker(here, level.maze.cols);
  run.player.dir = 1;
  run.facing = 1;
  run.checkpoint = here;
  for (const cell of run.thread) revealAround(run, cell, 2.6);
  revealAround(run, here, 5.5);
  run.steps = Math.round(level.parSteps * (0.35 + progress * 0.45));
  run.time = level.parTime * (0.3 + progress * 0.45);
  run.oil = 0.74;
  run.keysHeld = level.doors.length ? 1 : 0;
  run.gemsGot = Math.min(3, level.gems.length);
  [...run.gemsLeft].slice(0, run.gemsGot).forEach((c) => run.gemsLeft.delete(c));
  run.chalk = [level.solution[Math.floor(at * 0.4)], level.solution[Math.floor(at * 0.75)]];
  run.chalkLeft = 6;
  // Put the first gargoyle a few corridors away, route dashes visible.
  if (run.wardens.length) {
    const field = bfsField(level.maze, here);
    let best = -1, bestScore = 1e9;
    for (let i = 0; i < field.dist.length; i++) {
      if (field.dist[i] >= 4 && field.dist[i] <= 7 && Math.abs(field.dist[i] - 5) < bestScore) {
        bestScore = Math.abs(field.dist[i] - 5);
        best = i;
      }
    }
    if (best >= 0) {
      const w = run.wardens[0];
      w.walker = makeWalker(best, level.maze.cols);
      w.home = best;
      const target = level.solution[Math.min(level.solution.length - 1, at + 9)];
      const f2 = bfsField(level.maze, best);
      w.path = pathFrom(f2.prev, best, target) || [];
      revealAround(run, best, 3);
    }
  }
  return run;
}

export function stageShot(G, shot, seed) {
  if (shot === 'menu') {
    G.run = stageRun(5, seed, 0.55);
    G.levelIndex = 5;
    G.screen = 'menu';
    G.unlocked = 11;
    G.best = { 0: { stars: 3 }, 1: { stars: 3 }, 2: { stars: 2 }, 3: { stars: 3 }, 4: { stars: 2 }, 5: { stars: 1 } };
  } else if (shot === 'play') {
    G.run = stageRun(7, seed, 0.48);
    G.levelIndex = 7;
    G.screen = 'play';
    G.run.flareTimer = 2.5;
    G.run.message = 'Flare lit — the map remembers!';
    G.run.messageTimer = 3;
    if (G.run.wardens[0]) G.run.wardens[0].alert = 2;
  } else if (shot === 'win') {
    G.run = stageRun(5, seed, 0.97);
    G.levelIndex = 5;
    G.screen = 'win';
    G.run.stars = 3;
    G.run.time = G.run.level.parTime * 0.82;
    G.run.steps = Math.round(G.run.level.parSteps * 0.9);
    G.run.gemsGot = G.run.level.gems.length;
    G.run.gemsLeft.clear();
    for (let i = 0; i < 70; i++) {
      const exit = cellXY(G.run.level.maze.cols, G.run.level.exit);
      G.run.particles.push({
        x: exit.x + 0.5 + (Math.sin(i * 2.4) * (i % 7)) / 4,
        y: exit.y + 0.5 + (Math.cos(i * 1.9) * (i % 5)) / 4,
        vx: 0, vy: 0, life: 0.9, size: 3 + (i % 3),
        color: ['#7df9ff', '#ffd166', '#ff8fab', '#8affc1'][i % 4],
      });
    }
  } else {
    G.run = stageRun(5, seed, 0.62);
    G.levelIndex = 5;
    G.screen = 'play';
  }
  G.shotMode = true;
}
