// Maze generation: a growing tree whose mix knob slides between the
// recursive backtracker (always extend the newest cell: long river
// corridors) and Prim (extend a random cell: branchy thickets), then
// braiding opens a share of dead ends into loops. Walls are stored as
// north/east flags per cell; borders are implicit.

export const DIRS = [
  { dx: 0, dy: -1, name: 'north' },
  { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' },
];

export function cellIndex(cols, x, y) { return y * cols + x; }
export function cellXY(cols, i) { return { x: i % cols, y: Math.floor(i / cols) }; }

export function makeMaze(cols, rows) {
  return {
    cols, rows,
    north: new Array(cols * rows).fill(true),
    east: new Array(cols * rows).fill(true),
  };
}

export function hasWall(maze, x, y, dir) {
  const { cols, rows } = maze;
  if (dir === 0) return y === 0 || maze.north[cellIndex(cols, x, y)];
  if (dir === 1) return x === cols - 1 || maze.east[cellIndex(cols, x, y)];
  if (dir === 2) return y === rows - 1 || maze.north[cellIndex(cols, x, y + 1)];
  return x === 0 || maze.east[cellIndex(cols, x - 1, y)];
}

export function carve(maze, x, y, dir) {
  const { cols } = maze;
  if (dir === 0) maze.north[cellIndex(cols, x, y)] = false;
  else if (dir === 1) maze.east[cellIndex(cols, x, y)] = false;
  else if (dir === 2) maze.north[cellIndex(cols, x, y + 1)] = false;
  else maze.east[cellIndex(cols, x - 1, y)] = false;
}

export function neighbors(maze, x, y) {
  const out = [];
  for (let d = 0; d < 4; d++) {
    if (!hasWall(maze, x, y, d)) out.push({ x: x + DIRS[d].dx, y: y + DIRS[d].dy, dir: d });
  }
  return out;
}

export function degree(maze, x, y) { return neighbors(maze, x, y).length; }

export function generateGrowingTree(cols, rows, mix, rng) {
  const maze = makeMaze(cols, rows);
  const visited = new Array(cols * rows).fill(false);
  const startX = rng.int(0, cols - 1), startY = rng.int(0, rows - 1);
  const active = [cellIndex(cols, startX, startY)];
  visited[active[0]] = true;
  while (active.length) {
    const pickNewest = rng.next() < mix;
    const at = pickNewest ? active.length - 1 : rng.int(0, active.length - 1);
    const cell = active[at];
    const { x, y } = cellXY(cols, cell);
    const options = [];
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[cellIndex(cols, nx, ny)]) {
        options.push({ nx, ny, d });
      }
    }
    if (!options.length) { active.splice(at, 1); continue; }
    const step = rng.pick(options);
    carve(maze, x, y, step.d);
    const ni = cellIndex(cols, step.nx, step.ny);
    visited[ni] = true;
    active.push(ni);
  }
  return maze;
}

// Braiding: open walls at a share of dead ends, but only where the new
// loop is long (the cell across the wall is far away by corridor), so
// loops are real escape routes and not parallel-corridor wallpaper.
export function braidMaze(maze, share, rng, distField, protect) {
  const { cols, rows } = maze;
  const deadEnds = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (degree(maze, x, y) === 1 && !protect.has(cellIndex(cols, x, y))) deadEnds.push({ x, y });
  }
  rng.shuffle(deadEnds);
  const target = Math.round(deadEnds.length * share);
  let opened = 0;
  for (const cell of deadEnds) {
    if (opened >= target) break;
    if (degree(maze, cell.x, cell.y) !== 1) continue;
    const options = [];
    for (let d = 0; d < 4; d++) {
      const nx = cell.x + DIRS[d].dx, ny = cell.y + DIRS[d].dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!hasWall(maze, cell.x, cell.y, d)) continue;
      if (protect.has(cellIndex(cols, nx, ny))) continue;
      const far = Math.abs(distField[cellIndex(cols, nx, ny)] - distField[cellIndex(cols, cell.x, cell.y)]);
      if (far >= 4) options.push({ d, far });
    }
    if (!options.length) continue;
    options.sort((a, b) => b.far - a.far);
    carve(maze, cell.x, cell.y, options[0].d);
    opened++;
  }
  return opened;
}

export function edgeKey(a, b) { return a < b ? `${a}-${b}` : `${b}-${a}`; }
