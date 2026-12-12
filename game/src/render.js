// Rendering: the whole maze on one screen, three layers of sight
// (unknown silhouette, remembered stone, lantern-lit), a golden thread
// where Juzi has walked, and the exit as the only cold light in a warm
// world. The right panel carries the filling map, tools and name card.

import { VIEW, THEMES, EXIT_CYAN, GOLD, INK } from './config.js';
import { cellXY, hasWall, DIRS } from './maze-gen.js';
import { walkerPos } from './world.js';

export function mazeGeometry(run) {
  const { cols, rows } = run.level.maze;
  const cell = Math.min(VIEW.mazeW / cols, VIEW.mazeH / rows);
  return {
    cell,
    ox: VIEW.mazeX + (VIEW.mazeW - cell * cols) / 2,
    oy: VIEW.mazeY + (VIEW.mazeH - cell * rows) / 2,
    cols, rows,
  };
}

export function lightRadius(run) {
  const dark = run.level.cfg.dark;
  const base = dark > 90 ? 99 : dark * (0.42 + 0.58 * run.oil);
  return base + (run.flareTimer > 0 ? 3.5 : 0);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawScene(ctx, G, now) {
  const run = G.run;
  const theme = THEMES[run.level.cfg.theme];
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#141b3d');
  grad.addColorStop(1, '#0b1026');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawStars(ctx, now);
  const geo = mazeGeometry(run);
  ctx.save();
  if (run.shake > 0) ctx.translate((Math.random() - 0.5) * run.shake * 14, (Math.random() - 0.5) * run.shake * 14);
  drawMaze(ctx, G, geo, theme, now);
  drawEntities(ctx, G, geo, now);
  ctx.restore();
  drawHud(ctx, G, now);
  drawPanel(ctx, G, now);
  if (run.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,60,60,${run.hurtFlash * 0.28})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (G.screen === 'menu') drawMenu(ctx, G, now);
  if (G.screen === 'win') drawWin(ctx, G, now);
  if (G.screen === 'pause') drawPause(ctx, G);
}

function drawStars(ctx, now) {
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % VIEW.w, y = (i * 97) % VIEW.h;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(now * 0.001 + i));
    ctx.globalAlpha = tw * 0.5;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawMaze(ctx, G, geo, theme, now) {
  const run = G.run, maze = run.level.maze;
  const { cell, ox, oy, cols, rows } = geo;
  const p = walkerPos(run.player, cols);
  const radius = lightRadius(run);
  // Stone slab under the maze.
  rr(ctx, ox - 12, oy - 12, cell * cols + 24, cell * rows + 24, 16);
  ctx.fillStyle = '#1c2450';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
    const lit = d <= radius;
    const seen = run.explored[i] === 1;
    ctx.fillStyle = lit ? theme.floorLit : seen ? theme.floorMem : theme.floorDark;
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    if (lit && (x + y) % 2 === 0) {
      ctx.fillStyle = 'rgba(120,85,30,0.08)';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }

  // Golden thread: everywhere Juzi has walked this run.
  ctx.strokeStyle = 'rgba(232,150,20,0.95)';
  ctx.lineWidth = Math.max(2.5, cell * 0.13);
  ctx.lineCap = 'round';
  ctx.setLineDash([0.1, cell * 0.34]);
  ctx.beginPath();
  run.thread.forEach((c, idx) => {
    const { x, y } = cellXY(cols, c);
    const px = ox + (x + 0.5) * cell, py = oy + (y + 0.5) * cell;
    if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Walls: thick rounded stone, bright on top where the lantern reaches.
  const wallW = Math.max(3.5, cell * 0.27);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
    const lit = d <= radius, seen = run.explored[i] === 1;
    ctx.strokeStyle = lit ? theme.wallLit : seen ? theme.wallMem : '#39406e';
    ctx.lineWidth = wallW;
    ctx.lineCap = 'round';
    for (let dir = 0; dir < 4; dir++) {
      if (!hasWall(maze, x, y, dir)) continue;
      if ((dir === 2 && y < rows - 1) || (dir === 3 && x > 0)) continue;
      const x0 = ox + x * cell, y0 = oy + y * cell;
      ctx.beginPath();
      if (dir === 0) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
      if (dir === 1) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
      if (dir === 2) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
      if (dir === 3) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
      ctx.stroke();
      if (lit) {
        ctx.strokeStyle = 'rgba(255,240,200,0.35)';
        ctx.lineWidth = Math.max(1, wallW * 0.32);
        ctx.stroke();
        ctx.strokeStyle = theme.wallLit;
        ctx.lineWidth = wallW;
      }
    }
  }
  drawCrackedAndDoors(ctx, G, geo, now);
}

function edgeMidpoint(geo, a, b) {
  const A = cellXY(geo.cols, a), B = cellXY(geo.cols, b);
  return {
    x: geo.ox + ((A.x + B.x) / 2 + 0.5) * geo.cell,
    y: geo.oy + ((A.y + B.y) / 2 + 0.5) * geo.cell,
    vertical: A.y === B.y,
  };
}

function drawCrackedAndDoors(ctx, G, geo, now) {
  const run = G.run;
  for (const c of run.cracked) {
    if (c.broken) continue;
    const m = edgeMidpoint(geo, c.a, c.b);
    ctx.save();
    ctx.translate(m.x, m.y);
    if (!m.vertical) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#9a8a76';
    rr(ctx, -geo.cell * 0.11, -geo.cell * 0.5, geo.cell * 0.22, geo.cell, 3);
    ctx.fill();
    ctx.strokeStyle = '#3a2f22';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -geo.cell * 0.45);
    ctx.lineTo(geo.cell * 0.08, -geo.cell * 0.15);
    ctx.lineTo(-geo.cell * 0.07, geo.cell * 0.12);
    ctx.lineTo(geo.cell * 0.05, geo.cell * 0.45);
    ctx.stroke();
    ctx.restore();
  }
  for (const door of run.doors) {
    const m = edgeMidpoint(geo, door.a, door.b);
    ctx.save();
    ctx.translate(m.x, m.y);
    if (!m.vertical) ctx.rotate(Math.PI / 2);
    const w = geo.cell * 0.30, h = geo.cell * 1.02;
    ctx.fillStyle = door.locked ? '#6e4a1f' : 'rgba(110,74,31,0.35)';
    rr(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = door.locked ? GOLD : 'rgba(255,209,102,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (door.locked) {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(0, 0, geo.cell * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a2f0d';
      ctx.beginPath();
      ctx.arc(0, -geo.cell * 0.03, geo.cell * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-geo.cell * 0.028, -geo.cell * 0.02, geo.cell * 0.056, geo.cell * 0.11);
    }
    ctx.restore();
  }
}

function cellCenter(geo, cellIdx) {
  const { x, y } = cellXY(geo.cols, cellIdx);
  return { x: geo.ox + (x + 0.5) * geo.cell, y: geo.oy + (y + 0.5) * geo.cell };
}

function drawEntities(ctx, G, geo, now) {
  const run = G.run, cols = geo.cols, cell = geo.cell;
  // Start marker.
  const st = cellCenter(geo, run.level.start);
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(st.x, st.y, cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'START', st.x, st.y - cell * 0.55, Math.max(9, cell * 0.26), GOLD, 'center', 800);

  for (const c of run.chalk) {
    const p = cellCenter(geo, c);
    drawPaw(ctx, p.x, p.y, cell * 0.30, 'rgba(255,255,255,0.9)');
  }
  for (const c of run.gemsLeft) {
    if (!run.explored[c]) continue;
    const p = cellCenter(geo, c);
    const bob = Math.sin(now * 0.004 + c) * cell * 0.05;
    drawGem(ctx, p.x, p.y + bob, cell * 0.30, now);
  }
  for (const c of run.oilsLeft) {
    if (!run.explored[c]) continue;
    const p = cellCenter(geo, c);
    drawFlask(ctx, p.x, p.y, cell * 0.34, '#ff9e57');
  }
  for (const c of run.flaresLeft) {
    if (!run.explored[c]) continue;
    const p = cellCenter(geo, c);
    drawFlask(ctx, p.x, p.y, cell * 0.34, '#ff5d73');
  }
  for (const c of run.keysLeft) {
    if (!run.explored[c]) continue;
    const p = cellCenter(geo, c);
    const bob = Math.sin(now * 0.005 + c * 2) * cell * 0.07;
    drawKey(ctx, p.x, p.y + bob, cell * 0.52, now);
    text(ctx, 'KEY', p.x, p.y + cell * 0.55, Math.max(9, cell * 0.27), GOLD, 'center', 900);
  }
  for (const c of run.level.traps) {
    const p = cellCenter(geo, c);
    const phase = (now * 0.001 + c * 0.37) % 2.4;
    const up = phase < 0.9 ? Math.min(1, phase / 0.18) : phase > 1.9 ? Math.max(0, (2.4 - phase) / 0.3) : 1;
    drawSpikes(ctx, p.x, p.y, cell, up, phase > 1.65 && phase <= 1.9);
  }
  run.level.portals.forEach((c, i) => {
    const p = cellCenter(geo, c);
    drawPortal(ctx, p.x, p.y, cell * 0.42, now, i);
  });

  drawExit(ctx, G, geo, now);

  // Gargoyle patrol routes: faint red dashes the player can plan around.
  for (const w of run.wardens) {
    if (w.path.length > 1) {
      ctx.strokeStyle = 'rgba(255,80,80,0.4)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      w.path.forEach((c, i) => {
        const p = cellCenter(geo, c);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (const w of run.wardens) {
    const pos = walkerPos(w.walker, cols);
    const px = geo.ox + pos.x * cell, py = geo.oy + pos.y * cell;
    drawGargoyle(ctx, px, py, cell * 0.95, now + w.phase * 1000, w.alert > 0);
  }

  const p = walkerPos(run.player, cols);
  const px = geo.ox + p.x * cell, py = geo.oy + p.y * cell;
  // Lantern glow.
  const glowR = cell * Math.min(lightRadius(run), 7);
  const glow = ctx.createRadialGradient(px, py, cell * 0.2, px, py, glowR);
  glow.addColorStop(0, 'rgba(255,190,80,0.34)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, glowR, 0, Math.PI * 2);
  ctx.fill();
  if (run.invuln <= 0 || Math.floor(now / 120) % 2 === 0) {
    drawJuzi(ctx, px, py, cell * 1.14, run.facing, run.bobPhase, now);
  }
  // Name plate, always on.
  const label = 'JUZI';
  ctx.font = `900 ${Math.max(11, cell * 0.34)}px "Trebuchet MS", sans-serif`;
  const tw = ctx.measureText(label).width + 14;
  const plateY = Math.max(geo.oy + 4, py - cell * 0.98);
  rr(ctx, px - tw / 2, plateY, tw, Math.max(16, cell * 0.44), 8);
  ctx.fillStyle = 'rgba(20,16,8,0.78)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, px, plateY + Math.max(16, cell * 0.44) / 2, Math.max(11, cell * 0.34), GOLD, 'center', 900);

  for (const part of run.particles) {
    ctx.globalAlpha = Math.max(0, part.life);
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(geo.ox + part.x * cell, geo.oy + part.y * cell, part.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawExit(ctx, G, geo, now) {
  const run = G.run, cell = geo.cell;
  const p = cellCenter(geo, run.level.exit);
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.004);
  // Cold light pillar: the one cyan thing in a warm maze.
  const pillar = ctx.createLinearGradient(0, p.y - cell * 3.2, 0, p.y);
  pillar.addColorStop(0, 'rgba(125,249,255,0)');
  pillar.addColorStop(1, `rgba(125,249,255,${0.5 + pulse * 0.3})`);
  ctx.fillStyle = pillar;
  ctx.fillRect(p.x - cell * 0.42, p.y - cell * 3.2, cell * 0.84, cell * 3.2);
  ctx.strokeStyle = `rgba(125,249,255,${0.5 + pulse * 0.5})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, cell * (0.48 + pulse * 0.10), 0, Math.PI * 2);
  ctx.stroke();
  // Gate arch.
  ctx.strokeStyle = EXIT_CYAN;
  ctx.lineWidth = Math.max(3, cell * 0.13);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - cell * 0.34, p.y + cell * 0.42);
  ctx.lineTo(p.x - cell * 0.34, p.y - cell * 0.18);
  ctx.arc(p.x, p.y - cell * 0.18, cell * 0.34, Math.PI, 0);
  ctx.lineTo(p.x + cell * 0.34, p.y + cell * 0.42);
  ctx.stroke();
  ctx.fillStyle = 'rgba(190,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(p.x, p.y - cell * 0.05, cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
  const label = 'EXIT';
  ctx.font = `900 ${Math.max(12, cell * 0.38)}px "Trebuchet MS", sans-serif`;
  const tw = ctx.measureText(label).width + 16;
  const exitPlateY = Math.max(geo.oy + 4, p.y - cell * 1.28);
  rr(ctx, p.x - tw / 2, exitPlateY, tw, Math.max(18, cell * 0.5), 9);
  ctx.fillStyle = 'rgba(4,40,48,0.85)';
  ctx.fill();
  ctx.strokeStyle = EXIT_CYAN;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, p.x, exitPlateY + Math.max(18, cell * 0.5) / 2, Math.max(12, cell * 0.38), EXIT_CYAN, 'center', 900);
}

export function drawJuzi(ctx, x, y, s, facing, bobPhase, now) {
  const bob = Math.sin(bobPhase) * s * 0.045;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(facing, 1);
  // Tail, big and fluffy, silver-grey with dark rings.
  ctx.strokeStyle = '#8d99ae';
  ctx.lineWidth = s * 0.20;
  ctx.lineCap = 'round';
  const wag = Math.sin(now * 0.006 + bobPhase) * s * 0.10;
  ctx.beginPath();
  ctx.moveTo(-s * 0.30, s * 0.28);
  ctx.quadraticCurveTo(-s * 0.62, s * 0.10 + wag, -s * 0.55, -s * 0.28 + wag);
  ctx.stroke();
  ctx.strokeStyle = '#5d6b82';
  ctx.lineWidth = s * 0.20;
  ctx.beginPath();
  ctx.moveTo(-s * 0.58, -s * 0.12 + wag);
  ctx.lineTo(-s * 0.55, -s * 0.28 + wag);
  ctx.stroke();
  // Body: silver-grey long fur, white chest.
  ctx.fillStyle = '#aeb9cc';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.14, s * 0.36, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f6fb';
  ctx.beginPath();
  ctx.ellipse(s * 0.16, s * 0.24, s * 0.20, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Red cape behind the shoulders.
  ctx.fillStyle = '#c73e4e';
  ctx.beginPath();
  ctx.moveTo(-s * 0.30, -s * 0.18);
  ctx.quadraticCurveTo(-s * 0.52, s * 0.30, -s * 0.26, s * 0.46);
  ctx.quadraticCurveTo(-s * 0.10, s * 0.10, -s * 0.08, -s * 0.20);
  ctx.closePath();
  ctx.fill();
  // Head with ears.
  ctx.fillStyle = '#aeb9cc';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.26, -s * 0.34);
    ctx.lineTo(side * s * 0.34, -s * 0.62);
    ctx.lineTo(side * s * 0.05, -s * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2a7bb';
    ctx.beginPath();
    ctx.moveTo(side * s * 0.24, -s * 0.40);
    ctx.lineTo(side * s * 0.29, -s * 0.55);
    ctx.lineTo(side * s * 0.12, -s * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aeb9cc';
  }
  ctx.beginPath();
  ctx.arc(s * 0.04, -s * 0.26, s * 0.34, 0, Math.PI * 2);
  ctx.fill();
  // Tabby stripes.
  ctx.strokeStyle = '#6d7c94';
  ctx.lineWidth = s * 0.045;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(s * 0.04 + i * s * 0.13, -s * 0.58);
    ctx.lineTo(s * 0.04 + i * s * 0.13, -s * 0.46);
    ctx.stroke();
  }
  // Green eyes, pink nose.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2f9e5f';
    ctx.beginPath();
    ctx.ellipse(s * 0.04 + side * s * 0.14, -s * 0.28, s * 0.065, s * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10231a';
    ctx.beginPath();
    ctx.ellipse(s * 0.04 + side * s * 0.14, -s * 0.28, s * 0.028, s * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f28bab';
  ctx.beginPath();
  ctx.moveTo(s * 0.01, -s * 0.16);
  ctx.lineTo(s * 0.07, -s * 0.16);
  ctx.lineTo(s * 0.04, -s * 0.11);
  ctx.closePath();
  ctx.fill();
  // Little gold crown with a red gem.
  ctx.save();
  ctx.translate(s * 0.04, -s * 0.62);
  ctx.rotate(-0.10);
  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.moveTo(-s * 0.17, 0);
  ctx.lineTo(-s * 0.17, -s * 0.15);
  ctx.lineTo(-s * 0.08, -s * 0.05);
  ctx.lineTo(0, -s * 0.19);
  ctx.lineTo(s * 0.08, -s * 0.05);
  ctx.lineTo(s * 0.17, -s * 0.15);
  ctx.lineTo(s * 0.17, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e63950';
  ctx.beginPath();
  ctx.arc(0, -s * 0.045, s * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Lantern on a little pole, swinging as she walks.
  const swing = Math.sin(bobPhase * 0.9) * 0.18;
  ctx.save();
  ctx.translate(s * 0.38, s * 0.05);
  ctx.rotate(swing);
  ctx.strokeStyle = '#5a3d16';
  ctx.lineWidth = s * 0.045;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.34);
  ctx.lineTo(0, -s * 0.05);
  ctx.stroke();
  const lg = ctx.createRadialGradient(0, s * 0.10, 1, 0, s * 0.10, s * 0.34);
  lg.addColorStop(0, 'rgba(255,220,130,0.95)');
  lg.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(0, s * 0.10, s * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a1d';
  rr(ctx, -s * 0.11, -s * 0.05, s * 0.22, s * 0.30, s * 0.05);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  rr(ctx, -s * 0.075, -s * 0.01, s * 0.15, s * 0.22, s * 0.04);
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.11, s * 0.045, s * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawGargoyle(ctx, x, y, s, now, alert) {
  const hover = Math.sin(now * 0.005) * s * 0.05;
  ctx.save();
  ctx.translate(x, y + hover);
  // Stone wings.
  ctx.fillStyle = '#4a5064';
  for (const side of [-1, 1]) {
    const flap = Math.sin(now * 0.008) * s * 0.08;
    ctx.beginPath();
    ctx.moveTo(side * s * 0.14, -s * 0.10);
    ctx.quadraticCurveTo(side * s * 0.58, -s * 0.44 + flap, side * s * 0.62, -s * 0.05 + flap);
    ctx.quadraticCurveTo(side * s * 0.40, -s * 0.02, side * s * 0.34, s * 0.16);
    ctx.quadraticCurveTo(side * s * 0.20, s * 0.02, side * s * 0.14, s * 0.10);
    ctx.closePath();
    ctx.fill();
  }
  // Cloaked stone body.
  ctx.fillStyle = '#5d6579';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.46);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.30, s * 0.30, s * 0.42);
  ctx.lineTo(s * 0.14, s * 0.30);
  ctx.lineTo(0, s * 0.46);
  ctx.lineTo(-s * 0.14, s * 0.30);
  ctx.lineTo(-s * 0.30, s * 0.42);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.30, 0, -s * 0.46);
  ctx.fill();
  // Horns and hood shadow.
  ctx.strokeStyle = '#39405a';
  ctx.lineWidth = s * 0.08;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.16, -s * 0.40);
    ctx.quadraticCurveTo(side * s * 0.34, -s * 0.58, side * s * 0.30, -s * 0.70);
    ctx.stroke();
  }
  ctx.fillStyle = '#171c30';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.24, s * 0.20, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Red eyes, brighter when it has your scent.
  ctx.fillStyle = alert ? '#ff2233' : '#c73e4e';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * s * 0.085, -s * 0.26, s * (alert ? 0.055 : 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
  if (alert) text(ctx, '!', 0, -s * 0.82, s * 0.42, '#ff5566', 'center', 900);
  ctx.restore();
}

function drawKey(ctx, x, y, s, now) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now * 0.003) * 0.25 - 0.5);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = s * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-s * 0.26, 0, s * 0.20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.07, 0);
  ctx.lineTo(s * 0.42, 0);
  ctx.moveTo(s * 0.28, 0);
  ctx.lineTo(s * 0.28, s * 0.18);
  ctx.moveTo(s * 0.42, 0);
  ctx.lineTo(s * 0.42, s * 0.24);
  ctx.stroke();
  ctx.restore();
}

function drawGem(ctx, x, y, s, now) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now * 0.004 + x) * 0.2);
  ctx.fillStyle = '#4dd8ff';
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.75, -s * 0.2);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.75, -s * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.75, -s * 0.2);
  ctx.lineTo(0, -s * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFlask(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y + s * 0.25, s * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - s * 0.18, y - s * 0.75, s * 0.36, s * 0.55);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(x - s * 0.22, y + s * 0.05, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawPaw(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.25, s * 0.55, s * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(x + i * s * 0.55, y - s * 0.35 - (i === 0 ? s * 0.18 : 0), s * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpikes(ctx, x, y, cell, up, warning) {
  ctx.fillStyle = warning ? 'rgba(255,90,90,0.5)' : 'rgba(60,50,40,0.55)';
  rr(ctx, x - cell * 0.42, y - cell * 0.42, cell * 0.84, cell * 0.84, 5);
  ctx.fill();
  if (up <= 0.02) {
    ctx.fillStyle = 'rgba(40,34,28,0.8)';
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      ctx.beginPath();
      ctx.arc(x + i * cell * 0.24, y + j * cell * 0.24, cell * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = '#c9d2e0';
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const sx = x + i * cell * 0.24, sy = y + j * cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(sx - cell * 0.09, sy + cell * 0.10);
    ctx.lineTo(sx, sy - cell * 0.26 * up);
    ctx.lineTo(sx + cell * 0.09, sy + cell * 0.10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPortal(ctx, x, y, s, now, idx) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(now * 0.002 * (idx ? -1 : 1));
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ring % 2 ? 'rgba(190,130,255,0.85)' : 'rgba(125,249,255,0.7)';
    ctx.lineWidth = 3 - ring * 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, s * (1 - ring * 0.26), ring * 1.1, ring * 1.1 + Math.PI * 1.45);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, G, now) {
  const run = G.run;
  rr(ctx, 12, 8, VIEW.w - 24, VIEW.hudH - 10, 12);
  ctx.fillStyle = 'rgba(16,20,46,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, `LEVEL ${run.levelIndex + 1}/12`, 30, 34, 21, GOLD, 'left', 900);
  text(ctx, run.level.cfg.name.toUpperCase(), 196, 34, 19, INK, 'left', 800);
  const exploredPct = Math.round(100 * run.explored.reduce((a, b) => a + b, 0) / run.explored.length);
  text(ctx, `⏱ ${fmtTime(run.time + run.penalty)}`, 560, 34, 27, '#ffffff', 'center', 900);
  text(ctx, `STEPS ${run.steps}`, 720, 34, 21, INK, 'center', 800);
  text(ctx, `MAP ${exploredPct}%`, 852, 34, 21, EXIT_CYAN, 'center', 800);
  text(ctx, `◆ ${run.gemsGot}/${run.level.gems.length}`, 972, 34, 21, '#4dd8ff', 'center', 800);
  text(ctx, `★ target ${fmtTime(run.level.parTime)}`, 1120, 34, 19, GOLD, 'center', 800);
  if (run.messageTimer > 0) {
    ctx.font = '800 20px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(run.message).width + 36;
    rr(ctx, VIEW.w / 2 - tw / 2, VIEW.h - 52, tw, 38, 19);
    ctx.fillStyle = 'rgba(16,20,46,0.92)';
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    text(ctx, run.message, VIEW.w / 2, VIEW.h - 33, 20, INK, 'center', 800);
  }
}

function drawPanel(ctx, G, now) {
  const run = G.run, x = VIEW.panelX, w = VIEW.panelW;
  rr(ctx, x, VIEW.mazeY, w, VIEW.mazeH, 16);
  ctx.fillStyle = 'rgba(16,20,46,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'MAP — fills as you explore', x + 18, VIEW.mazeY + 24, 17, GOLD, 'left', 900);
  drawMinimap(ctx, G, x + 18, VIEW.mazeY + 42, w - 36, 208);

  let y = VIEW.mazeY + 266;
  const locked = run.doors.filter((d) => d.locked).length;
  const objective = locked > 0 && run.keysHeld === 0
    ? 'Find the golden key, then the locked door.'
    : locked > 0 ? 'You hold a key — open the locked door.'
    : 'Follow the cold light to the EXIT gate.';
  text(ctx, 'OBJECTIVE', x + 18, y, 15, GOLD, 'left', 900);
  wrapText(ctx, objective, x + 18, y + 24, w - 36, 19, INK);
  y += 66;

  // Tools grid.
  const tools = [
    { icon: '🗝', label: 'KEYS', count: run.keysHeld, hint: 'auto-open' },
    { icon: '💣', label: 'BOMBS', count: run.bombs, hint: 'B · cracked wall' },
    { icon: '🐾', label: 'CHALK', count: run.chalkLeft, hint: 'Q / right-click' },
    { icon: '✦', label: 'FLARES', count: run.flares, hint: 'F · reveal map' },
  ];
  tools.forEach((tool, i) => {
    const tx = x + 18 + (i % 2) * ((w - 36) / 2 + 4);
    const ty = y + Math.floor(i / 2) * 66;
    rr(ctx, tx, ty, (w - 44) / 2, 58, 10);
    ctx.fillStyle = 'rgba(255,209,102,0.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.35)';
    ctx.stroke();
    text(ctx, tool.icon, tx + 24, ty + 24, 24, INK, 'center', 700);
    text(ctx, `${tool.label} ×${tool.count}`, tx + 48, ty + 20, 16, INK, 'left', 900);
    text(ctx, tool.hint, tx + 48, ty + 42, 12.5, 'rgba(247,236,210,0.75)', 'left', 600);
  });
  y += 138;

  // Lantern oil.
  text(ctx, 'LANTERN OIL', x + 18, y, 15, GOLD, 'left', 900);
  rr(ctx, x + 18, y + 14, w - 36, 16, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  rr(ctx, x + 18, y + 14, (w - 36) * Math.max(0.02, run.oil), 16, 8);
  ctx.fillStyle = run.oil < 0.25 ? '#ff5d73' : '#ffb84d';
  ctx.fill();
  y += 48;

  // Name card.
  rr(ctx, x + 18, y, w - 36, 66, 12);
  ctx.fillStyle = 'rgba(255,209,102,0.12)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  drawJuzi(ctx, x + 56, y + 36, 54, 1, now * 0.006, now);
  text(ctx, 'JUZI', x + 100, y + 23, 25, GOLD, 'left', 900);
  text(ctx, 'the Lantern Cat', x + 100, y + 48, 15, INK, 'left', 600);
  y += 80;
  text(ctx, 'WASD / arrows move · click corridor to walk', x + 18, y, 14, 'rgba(247,236,210,0.85)', 'left', 600);
  text(ctx, 'Shift dash · P pause · R restart · M menu', x + 18, y + 22, 14, 'rgba(247,236,210,0.85)', 'left', 600);
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `700 ${size}px "Trebuchet MS", sans-serif`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, x, ly, size, color, 'left', 700);
      line = word; ly += size + 5;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, x, ly, size, color, 'left', 700);
}

function drawMinimap(ctx, G, x, y, w, h) {
  const run = G.run, maze = run.level.maze;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#e8d9ae';
  ctx.fill();
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 2;
  ctx.stroke();
  const cell = Math.min((w - 16) / maze.cols, (h - 16) / maze.rows);
  const ox = x + (w - cell * maze.cols) / 2, oy = y + (h - cell * maze.rows) / 2;
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    const i = cy * maze.cols + cx;
    if (!run.explored[i]) continue;
    ctx.fillStyle = '#fff6da';
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
    ctx.strokeStyle = '#6b5433';
    ctx.lineWidth = Math.max(1, cell * 0.16);
    for (let d = 0; d < 4; d++) {
      if (!hasWall(maze, cx, cy, d)) continue;
      if ((d === 2 && cy < maze.rows - 1) || (d === 3 && cx > 0)) continue;
      ctx.beginPath();
      const x0 = ox + cx * cell, y0 = oy + cy * cell;
      if (d === 0) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
      if (d === 1) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
      if (d === 2) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
      if (d === 3) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
      ctx.stroke();
    }
  }
  // Golden thread on the map too.
  ctx.strokeStyle = 'rgba(230,150,20,0.9)';
  ctx.lineWidth = Math.max(1.5, cell * 0.22);
  ctx.beginPath();
  run.thread.forEach((c, i) => {
    const { x: cx, y: cy } = cellXY(maze.cols, c);
    const px = ox + (cx + 0.5) * cell, py = oy + (cy + 0.5) * cell;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();
  const exit = cellXY(maze.cols, run.level.exit);
  text(ctx, '★', ox + (exit.x + 0.5) * cell, oy + (exit.y + 0.5) * cell, Math.max(13, cell * 1.1), '#0891b2', 'center', 900);
  for (const c of run.keysLeft) {
    if (!run.explored[c]) continue;
    const k = cellXY(maze.cols, c);
    text(ctx, '🗝', ox + (k.x + 0.5) * cell, oy + (k.y + 0.5) * cell, Math.max(11, cell * 0.9), '#b8860b', 'center', 700);
  }
  const p = walkerPos(run.player, maze.cols);
  ctx.fillStyle = '#c73e4e';
  ctx.beginPath();
  ctx.arc(ox + p.x * cell, oy + p.y * cell, Math.max(3.5, cell * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawMenu(ctx, G, now) {
  ctx.fillStyle = 'rgba(8,10,28,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, 240, 66, 800, 588, 24);
  ctx.fillStyle = 'rgba(18,22,52,0.97)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawJuzi(ctx, 400, 196, 150, 1, now * 0.006, now);
  text(ctx, 'JUZI', 520, 138, 64, GOLD, 'left', 900);
  text(ctx, 'and the Lantern Maze', 522, 188, 34, INK, 'left', 800);
  text(ctx, '12 mazes · 5 weaves · keys, bombs, gargoyles · one cold-lit way out', 522, 228, 18, EXIT_CYAN, 'left', 700);
  const chips = ['🗝 locked doors', '💣 cracked walls', '🐾 chalk marks', '✦ flares', '🧵 golden thread', '🗿 gargoyle patrols'];
  chips.forEach((chip, i) => {
    const cx = 300 + (i % 3) * 238, cy = 282 + Math.floor(i / 3) * 46;
    rr(ctx, cx, cy, 222, 36, 18);
    ctx.fillStyle = 'rgba(255,209,102,0.13)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.45)';
    ctx.stroke();
    text(ctx, chip, cx + 111, cy + 19, 16.5, INK, 'center', 700);
  });
  text(ctx, 'CHOOSE A MAZE', 640, 404, 19, GOLD, 'center', 900);
  for (let i = 0; i < 12; i++) {
    const bx = 300 + (i % 6) * 116, by = 428 + Math.floor(i / 6) * 76;
    const unlocked = i <= G.unlocked;
    rr(ctx, bx, by, 100, 62, 12);
    ctx.fillStyle = unlocked ? 'rgba(255,209,102,0.18)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = unlocked ? GOLD : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, unlocked ? `${i + 1}` : '🔒', bx + 50, by + 24, 26, unlocked ? INK : 'rgba(255,255,255,0.5)', 'center', 900);
    const stars = G.best[i]?.stars || 0;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), bx + 50, by + 48, 15, GOLD, 'center', 700);
  }
  text(ctx, 'WASD / arrows or click a corridor · Q chalk · F flare · B bomb · Shift dash', 640, 612, 17, INK, 'center', 700);
  text(ctx, 'Press Enter to start · the map fills as you explore · wrong turns cost time, oil and stars', 640, 638, 15.5, 'rgba(247,236,210,0.8)', 'center', 600);
}

function drawWin(ctx, G, now) {
  const run = G.run;
  ctx.fillStyle = 'rgba(8,10,28,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, 360, 130, 560, 460, 24);
  ctx.fillStyle = 'rgba(18,22,52,0.97)';
  ctx.fill();
  ctx.strokeStyle = EXIT_CYAN;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawJuzi(ctx, 640, 252, 120, 1, now * 0.01, now);
  text(ctx, run.levelIndex >= 11 ? 'CROWN OF THE MAZE!' : 'OUT OF THE MAZE!', 640, 348, 38, EXIT_CYAN, 'center', 900);
  text(ctx, `${run.level.cfg.name} cleared`, 640, 388, 21, INK, 'center', 700);
  for (let i = 0; i < 3; i++) {
    text(ctx, i < run.stars ? '★' : '☆', 580 + i * 60, 438, 52, GOLD, 'center', 900);
  }
  text(ctx, `⏱ ${fmtTime(run.time + run.penalty)}   ·   STEPS ${run.steps}   ·   ◆ ${run.gemsGot}/${run.level.gems.length}`, 640, 492, 23, INK, 'center', 800);
  text(ctx, `par ${fmtTime(run.level.parTime)} · ${run.level.parSteps} steps`, 640, 524, 17, 'rgba(247,236,210,0.8)', 'center', 600);
  text(ctx, run.levelIndex >= 11 ? 'Enter — back to the menu, crown and all' : 'Enter — next maze · M — menu · R — run it again', 640, 562, 18, GOLD, 'center', 800);
}

function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(8,10,28,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  rr(ctx, 440, 250, 400, 220, 20);
  ctx.fillStyle = 'rgba(18,22,52,0.97)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  text(ctx, 'PAUSED', 640, 310, 40, GOLD, 'center', 900);
  text(ctx, 'P or Esc — keep exploring', 640, 366, 19, INK, 'center', 700);
  text(ctx, 'R — restart maze · M — menu', 640, 400, 19, INK, 'center', 700);
}
