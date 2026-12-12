// Miso and the Lantern Maze — main loop and game rules.
// Juzi the lantern cat crosses twelve mazes to the cold-lit exit gate:
// keys open locked doors, bombs crack shortcut walls, chalk and a
// golden thread mark the way back, flares fill the map, lantern oil
// shrinks the light, and stone gargoyles patrol the corridors.

import { VIEW, LEVELS } from './config.js';
import { buildLevel, freshRun, makeWalker, walkerPos } from './world.js';
import { hasWall, degree, cellIndex, cellXY, edgeKey, DIRS, carve } from './maze-gen.js';
import { bfsField, pathFrom, stepDownhill } from './pathfind.js';
import { drawScene, mazeGeometry, lightRadius } from './render.js';
import { attachInput, drainEvents, heldDir, dashHeld } from './input.js';
import { sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const G = {
  screen: 'menu',
  levelIndex: 0,
  run: null,
  unlocked: 0,
  best: {},
  shotMode: false,
  lowOilWarned: false,
  drumTimer: 0,
};

function loadProgress() {
  try {
    const raw = localStorage.getItem('juzi-lantern-maze');
    if (raw) {
      const data = JSON.parse(raw);
      G.unlocked = Math.min(11, data.unlocked || 0);
      G.best = data.best || {};
    }
  } catch { /* private mode: progress just does not persist */ }
}

function saveProgress() {
  try {
    localStorage.setItem('juzi-lantern-maze', JSON.stringify({ unlocked: G.unlocked, best: G.best }));
  } catch { /* see above */ }
}

function startLevel(index) {
  G.levelIndex = index;
  const level = buildLevel(index, 'juzi');
  G.run = freshRun(level, 'juzi');
  G.screen = 'play';
  G.lowOilWarned = false;
  reveal();
  say(`Level ${index + 1}: ${LEVELS[index].name}. Find the EXIT gate.`);
  status.textContent = `Level ${index + 1}, ${LEVELS[index].name}. Guide Juzi to the exit.`;
}

function say(message) {
  G.run.message = message;
  G.run.messageTimer = 3.2;
}

function reveal() {
  const run = G.run, maze = run.level.maze;
  const p = walkerPos(run.player, maze.cols);
  const radius = Math.min(4.2, lightRadius(run) + 0.6);
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= radius) run.explored[y * maze.cols + x] = 1;
  }
}

function lockedEdges() {
  return new Set(G.run.doors.filter((d) => d.locked).map((d) => d.edge));
}

function tryStep(walker, dir, isPlayer) {
  const run = G.run, maze = run.level.maze;
  const { x, y } = cellXY(maze.cols, walker.cell);
  if (hasWall(maze, x, y, dir)) {
    if (isPlayer) bumpWall(x, y, dir);
    return false;
  }
  const nx = x + DIRS[dir].dx, ny = y + DIRS[dir].dy;
  const target = cellIndex(maze.cols, nx, ny);
  const door = run.doors.find((d) => d.locked && d.edge === edgeKey(walker.cell, target));
  if (door) {
    if (!isPlayer) return false;
    if (run.keysHeld > 0) {
      run.keysHeld--;
      door.locked = false;
      sfx.door();
      say('The key turns. The door grinds open!');
      burst(target, '#ffd166', 18);
    } else {
      sfx.locked();
      say('Locked. Somewhere a golden key is waiting.');
      return false;
    }
  }
  walker.from = walker.cell;
  walker.to = target;
  walker.t = 0;
  walker.dir = dir;
  if (isPlayer) {
    run.facing = dir === 3 ? -1 : dir === 1 ? 1 : run.facing;
  }
  return true;
}

function bumpWall(x, y, dir) {
  const run = G.run, maze = run.level.maze;
  const nx = x + DIRS[dir].dx, ny = y + DIRS[dir].dy;
  const cracked = run.cracked.find((c) => !c.broken &&
    ((c.x === x && c.y === y && c.dir === dir) || (c.x === nx && c.y === ny && c.dir === (dir + 2) % 4)));
  sfx.bump();
  if (cracked && run.bombs > 0) say('A cracked wall! Press B to bomb a shortcut.');
  else if (cracked) say('A cracked wall — a bomb could open it.');
}

function onEnterCell(cell) {
  const run = G.run, maze = run.level.maze;
  run.steps++;
  run.thread.push(cell);
  if (run.thread.length > 900) run.thread.splice(0, run.thread.length - 900);
  const { x, y } = cellXY(maze.cols, cell);
  if (degree(maze, x, y) >= 3) run.checkpoint = cell;
  sfx.step();
  if (run.keysLeft.has(cell)) {
    run.keysLeft.delete(cell);
    run.keysHeld++;
    sfx.key();
    say('Golden key! Find the locked door.');
    burst(cell, '#ffd166', 16);
  }
  if (run.gemsLeft.has(cell)) {
    run.gemsLeft.delete(cell);
    run.gemsGot++;
    sfx.gem();
    burst(cell, '#4dd8ff', 12);
  }
  if (run.oilsLeft.has(cell)) {
    run.oilsLeft.delete(cell);
    run.oil = Math.min(1, run.oil + 0.45);
    sfx.oil();
    say('Lantern oil — the light blooms again.');
    burst(cell, '#ffb84d', 12);
  }
  if (run.flaresLeft.has(cell)) {
    run.flaresLeft.delete(cell);
    run.flares++;
    sfx.gem();
    say('A flare for the dark. Press F to light it.');
  }
  if (run.level.traps.includes(cell) && spikeIsUp(cell, performance.now())) {
    run.penalty += 3;
    run.hurtFlash = 0.8;
    sfx.spike();
    say('Spikes! +3 seconds. Watch their rhythm.');
    const back = run.thread[run.thread.length - 2] ?? run.level.start;
    run.player = makeWalker(back, maze.cols);
    run.autoPath = [];
    burst(cell, '#ff5d73', 14);
    return;
  }
  const portalAt = run.level.portals.indexOf(cell);
  if (portalAt >= 0 && run.portalCooldown <= 0) {
    const other = run.level.portals[1 - portalAt];
    run.player = makeWalker(other, maze.cols);
    run.thread.push(other);
    run.portalCooldown = 1.2;
    sfx.portal();
    say('The twin portals fold the maze.');
    burst(other, '#be82ff', 22);
    reveal();
    return;
  }
  if (cell === run.level.exit) finishLevel();
  reveal();
}

function spikeIsUp(cell, now) {
  const phase = (now * 0.001 + cell * 0.37) % 2.4;
  return phase > 0.18 && phase < 1.9;
}

function finishLevel() {
  const run = G.run;
  run.finished = true;
  const total = run.time + run.penalty;
  let stars = 1;
  if (total <= run.level.parTime * 1.25 && run.steps <= run.level.parSteps * 1.45) stars = 2;
  if (total <= run.level.parTime && run.steps <= run.level.parSteps * 1.2 && run.gemsGot >= Math.ceil(run.level.gems.length / 2)) stars = 3;
  run.stars = stars;
  G.screen = 'win';
  sfx.win();
  burst(run.level.exit, '#7df9ff', 46);
  burst(run.level.exit, '#ffd166', 30);
  if (!G.shotMode) {
    const prev = G.best[G.levelIndex];
    if (!prev || stars > prev.stars || total < prev.time) G.best[G.levelIndex] = { stars, time: Math.round(total) };
    G.unlocked = Math.max(G.unlocked, Math.min(11, G.levelIndex + 1));
    saveProgress();
  }
  status.textContent = `Maze cleared with ${stars} stars.`;
}

function burst(cell, color, count) {
  const run = G.run, maze = run.level.maze;
  const { x, y } = cellXY(maze.cols, cell);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    run.particles.push({
      x: x + 0.5, y: y + 0.5,
      vx: Math.cos(a) * (0.8 + (i % 5) * 0.35),
      vy: Math.sin(a) * (0.8 + (i % 5) * 0.35) - 0.6,
      life: 0.9, size: 2.5 + (i % 3), color,
    });
  }
}

function useChalk() {
  const run = G.run;
  const cell = run.player.cell;
  if (run.chalk.includes(cell)) { say('Already chalked — a paw print marks this spot.'); return; }
  if (run.chalkLeft <= 0) { say('Out of chalk. The golden thread still remembers.'); return; }
  run.chalk.push(cell);
  run.chalkLeft--;
  sfx.chalk();
  say('Chalk paw dropped. Dead ends fear you now.');
}

function useFlare() {
  const run = G.run, maze = run.level.maze;
  if (run.flares <= 0) { say('No flares left. Explore to fill the map.'); return; }
  run.flares--;
  run.flareTimer = 3;
  sfx.flare();
  const p = walkerPos(run.player, maze.cols);
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= 8) run.explored[y * maze.cols + x] = 1;
  }
  say('Flare lit — the map remembers!');
}

function useBomb() {
  const run = G.run, maze = run.level.maze;
  if (run.bombs <= 0) { say('No bombs. Cracked walls stay cracked.'); return; }
  const { x, y } = cellXY(maze.cols, run.player.cell);
  for (let d = 0; d < 4; d++) {
    const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
    const cracked = run.cracked.find((c) => !c.broken &&
      ((c.x === x && c.y === y && c.dir === d) || (c.x === nx && c.y === ny && c.dir === (d + 2) % 4)));
    if (cracked) {
      cracked.broken = true;
      carve(maze, cracked.x, cracked.y, cracked.dir);
      run.bombs--;
      run.shake = 1;
      sfx.bomb();
      say('BOOM — a shortcut of your own making!');
      burst(run.player.cell, '#ffb84d', 30);
      reveal();
      return;
    }
  }
  say('No cracked wall beside you. Bombs need a crack.');
}

function updatePlayer(dt) {
  const run = G.run;
  const walker = run.player;
  const dashing = dashHeld() && run.dashStamina > 0.05;
  run.dashStamina = Math.max(0, Math.min(1, run.dashStamina + (dashing ? -dt * 0.55 : dt * 0.4)));
  const speed = dashing ? 7.8 : 5.3;
  if (walker.t < 1) {
    // Reverse instantly: turning back never waits for the next junction.
    const want = run.bufferedDir >= 0 ? run.bufferedDir : heldDir();
    if (want >= 0 && want === (walker.dir + 2) % 4) {
      [walker.from, walker.to] = [walker.to, walker.from];
      walker.t = 1 - walker.t;
      walker.dir = want;
      run.bufferedDir = -1;
      run.autoPath = [];
    }
    walker.t += dt * speed;
    run.bobPhase += dt * speed * 2.4;
    if (walker.t >= 1) {
      walker.cell = walker.to;
      walker.from = walker.cell;
      walker.t = 1;
      onEnterCell(walker.cell);
      if (G.screen !== 'play') return;
    } else {
      reveal();
      return;
    }
  }
  // At a cell centre: buffered turn first, then held key, then click path.
  const want = run.bufferedDir >= 0 ? run.bufferedDir : heldDir();
  if (want >= 0) {
    run.autoPath = [];
    if (tryStep(walker, want, true)) { run.bufferedDir = -1; return; }
    if (run.bufferedDir >= 0 && want !== walker.dir && tryStep(walker, walker.dir, true)) return;
  }
  if (run.autoPath.length) {
    const next = run.autoPath[0];
    const a = cellXY(run.level.maze.cols, walker.cell);
    const b = cellXY(run.level.maze.cols, next);
    const dir = DIRS.findIndex((d) => a.x + d.dx === b.x && a.y + d.dy === b.y);
    if (dir >= 0 && tryStep(walker, dir, true)) { run.autoPath.shift(); return; }
    run.autoPath = [];
  }
}

function updateWardens(dt, now) {
  const run = G.run, maze = run.level.maze;
  const playerField = bfsField(maze, run.player.cell, lockedEdges());
  for (const w of run.wardens) {
    const walker = w.walker;
    const distToPlayer = playerField.dist[walker.cell];
    const sees = distToPlayer >= 0 && distToPlayer <= (w.hunter ? 9 : 6);
    w.alert = sees ? Math.min(2, w.alert + dt * 3) : Math.max(0, w.alert - dt);
    if (walker.t < 1) {
      walker.t += dt * w.speed * (w.alert > 0.4 ? 1.12 : 1);
      if (walker.t >= 1) {
        walker.cell = walker.to;
        walker.from = walker.cell;
        walker.t = 1;
      }
      continue;
    }
    if (w.wait > 0) { w.wait -= dt; continue; }
    if (sees && w.alert > 0.35) {
      const next = stepDownhill(maze, walker.cell, playerField.dist, lockedEdges());
      w.path = [walker.cell, next];
      if (next !== walker.cell) stepWalkerTo(walker, next);
      continue;
    }
    if (!w.path.length || w.path[0] !== walker.cell) {
      const field = bfsField(maze, walker.cell, lockedEdges());
      const far = [];
      for (let i = 0; i < field.dist.length; i++) if (field.dist[i] >= 8) far.push(i);
      const target = far.length ? far[Math.floor(Math.random() * far.length)] : w.home;
      w.path = pathFrom(field.prev, walker.cell, target) || [];
    }
    if (w.path.length > 1) {
      const next = w.path[1];
      if (stepWalkerTo(walker, next)) w.path.shift();
      else w.path = [];
    } else {
      w.path = [];
      w.wait = 0.6;
    }
  }
  // Catch check.
  if (run.invuln <= 0 && G.screen === 'play') {
    const p = walkerPos(run.player, maze.cols);
    for (const w of run.wardens) {
      const wp = walkerPos(w.walker, maze.cols);
      if (Math.hypot(p.x - wp.x, p.y - wp.y) < 0.46) {
        run.penalty += 5;
        run.hurtFlash = 1;
        run.invuln = 2;
        run.shake = 0.7;
        sfx.hurt();
        say('Caught by a gargoyle! +5 seconds, back to the last junction.');
        run.player = makeWalker(run.checkpoint, maze.cols);
        run.autoPath = [];
        burst(run.checkpoint, '#ff5d73', 18);
        reveal();
        break;
      }
    }
  }
  // Heartbeat drum when a gargoyle is close.
  G.drumTimer -= dt;
  const nearest = Math.min(...run.wardens.map((w) => playerField.dist[w.walker.cell] ?? 99), 99);
  if (nearest <= 4 && G.drumTimer <= 0) { sfx.drum(); G.drumTimer = 0.55; }
}

function stepWalkerTo(walker, target) {
  const maze = G.run.level.maze;
  const a = cellXY(maze.cols, walker.cell);
  const b = cellXY(maze.cols, target);
  const dir = DIRS.findIndex((d) => a.x + d.dx === b.x && a.y + d.dy === b.y);
  if (dir < 0) return false;
  return tryStep(walker, dir, false);
}

function update(dt, now) {
  const run = G.run;
  if (G.screen === 'play' && !G.shotMode) {
    run.time += dt;
    if (run.oilDrain > 0) {
      run.oil = Math.max(0.06, run.oil - run.oilDrain * dt);
      if (run.oil < 0.25 && !G.lowOilWarned) {
        G.lowOilWarned = true;
        say('The lantern gutters — find oil or hurry!');
      }
    }
    updatePlayer(dt);
    if (G.screen === 'play') updateWardens(dt, now);
  }
  run.messageTimer = Math.max(0, run.messageTimer - dt);
  run.flareTimer = Math.max(0, run.flareTimer - dt);
  run.invuln = Math.max(0, run.invuln - dt);
  run.hurtFlash = Math.max(0, run.hurtFlash - dt * 1.6);
  run.shake = Math.max(0, run.shake - dt * 2.2);
  run.portalCooldown = Math.max(0, run.portalCooldown - dt);
  run.bufferTimer -= dt;
  if (run.bufferTimer <= 0) run.bufferedDir = -1;
  for (const part of run.particles) {
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += dt * 1.4;
    part.life -= dt * 0.9;
  }
  run.particles = run.particles.filter((p) => p.life > 0);
}

function handleClick(x, y) {
  if (G.screen === 'menu') {
    for (let i = 0; i < 12; i++) {
      const bx = 300 + (i % 6) * 116, by = 428 + Math.floor(i / 6) * 76;
      if (x >= bx && x <= bx + 100 && y >= by && y <= by + 62 && i <= G.unlocked) {
        sfx.click();
        startLevel(i);
        return;
      }
    }
    return;
  }
  if (G.screen !== 'play') return;
  const run = G.run, geo = mazeGeometry(run);
  const cx = Math.floor((x - geo.ox) / geo.cell);
  const cy = Math.floor((y - geo.oy) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= geo.cols || cy >= geo.rows) return;
  const target = cellIndex(geo.cols, cx, cy);
  if (!run.explored[target]) { say('Unmapped. Explore or light a flare first.'); return; }
  const field = bfsField(run.level.maze, run.player.cell, lockedEdges());
  const path = pathFrom(field.prev, run.player.cell, target);
  if (path && path.length > 1) {
    run.autoPath = path.slice(1);
    say('Juzi pads along the known corridors…');
  }
}

function handleKey(code) {
  if (G.screen === 'menu') {
    if (code === 'Enter' || code === 'Space') startLevel(Math.min(G.unlocked, 11));
    return;
  }
  if (G.screen === 'win') {
    if (code === 'Enter') {
      if (G.levelIndex >= 11) { G.screen = 'menu'; }
      else startLevel(G.levelIndex + 1);
    }
    if (code === 'KeyM') G.screen = 'menu';
    if (code === 'KeyR') startLevel(G.levelIndex);
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    G.screen = G.screen === 'pause' ? 'play' : 'pause';
    return;
  }
  if (G.screen !== 'play') return;
  if (code === 'KeyM') G.screen = 'menu';
  else if (code === 'KeyR') startLevel(G.levelIndex);
  else if (code === 'KeyQ') useChalk();
  else if (code === 'KeyF') useFlare();
  else if (code === 'KeyB') useBomb();
}

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * VIEW.w,
    y: (e.clientY - rect.top) / rect.height * VIEW.h,
  };
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
  canvas.style.left = `${(window.innerWidth - VIEW.w * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - VIEW.h * scale) / 2}px`;
  canvas.style.position = 'fixed';
}

loadProgress();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(G, shot, params.get('seed') || '1');
} else {
  const level = buildLevel(5, 'juzi');
  G.run = freshRun(level, 'juzi');
  G.levelIndex = 5;
  // A lived-in maze behind the menu: thread walked, map half filled.
  const at = Math.floor(level.solution.length * 0.55);
  G.run.thread = level.solution.slice(0, at + 1);
  G.run.player = makeWalker(level.solution[at], level.maze.cols);
  for (const cell of G.run.thread) {
    const c = cellXY(level.maze.cols, cell);
    for (let y = 0; y < level.maze.rows; y++) for (let x = 0; x < level.maze.cols; x++) {
      if (Math.hypot(x - c.x, y - c.y) <= 2.6) G.run.explored[y * level.maze.cols + x] = 1;
    }
  }
  G.run.time = level.parTime * 0.55;
  G.run.steps = Math.round(level.parSteps * 0.6);
  G.screen = 'menu';
}
attachInput(canvas, toLogical);
fitCanvas();
window.addEventListener('resize', fitCanvas);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const ev of drainEvents()) {
    if (ev.type === 'dir') {
      if (G.screen === 'play') {
        G.run.bufferedDir = ev.dir;
        G.run.bufferTimer = 0.22;
      }
    } else if (ev.type === 'key') handleKey(ev.code);
    else if (ev.type === 'click') handleClick(ev.x, ev.y);
    else if (ev.type === 'rightclick' && G.screen === 'play') useChalk();
  }
  update(dt, now);
  drawScene(ctx, G, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
