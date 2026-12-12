// Breadth-first distance fields and paths over the maze graph. The
// distance field is the level designer's ruler: exit, keys, treasure,
// gargoyle spawns and par scores are all placed by corridor distance,
// and gargoyles hunt by walking downhill on the player's field.

import { cellIndex, cellXY, neighbors } from './maze-gen.js';

export function bfsField(maze, start, blockedEdges = null) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const prev = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[start] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const { x, y } = cellXY(maze.cols, cell);
    for (const n of neighbors(maze, x, y)) {
      const ni = cellIndex(maze.cols, n.x, n.y);
      if (blockedEdges && blockedEdges.has(cell < ni ? `${cell}-${ni}` : `${ni}-${cell}`)) continue;
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cell] + 1;
      prev[ni] = cell;
      queue.push(ni);
    }
  }
  return { dist, prev };
}

export function pathFrom(prev, start, goal) {
  if (goal !== start && prev[goal] === -1) return null;
  const path = [goal];
  let at = goal;
  while (at !== start) { at = prev[at]; path.push(at); }
  return path.reverse();
}

export function shortestPath(maze, start, goal, blockedEdges = null) {
  const { prev } = bfsField(maze, start, blockedEdges);
  return pathFrom(prev, start, goal);
}

export function farthestCell(dist) {
  let best = 0;
  for (let i = 1; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
  return best;
}

// Next step downhill on a distance field: how a hunting gargoyle moves.
export function stepDownhill(maze, cell, dist, blockedEdges = null) {
  const { x, y } = cellXY(maze.cols, cell);
  let best = cell, bestDist = dist[cell];
  for (const n of neighbors(maze, x, y)) {
    const ni = cellIndex(maze.cols, n.x, n.y);
    if (blockedEdges && blockedEdges.has(cell < ni ? `${cell}-${ni}` : `${ni}-${cell}`)) continue;
    if (dist[ni] !== -1 && dist[ni] < bestDist) { bestDist = dist[ni]; best = ni; }
  }
  return best;
}
