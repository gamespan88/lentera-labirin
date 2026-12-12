// maze-gen.js — seeded procedural maze: recursive backtracker, then braiding
// (a few walls knocked down) so there are loops and real route choices,
// plus BFS helpers the world, patrols, click-to-move and staging all share.
import { shuffled, randInt } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 0, opposite: 2, name: 'up' },
  { dx: 1, dy: 0, wall: 1, opposite: 3, name: 'right' },
  { dx: 0, dy: 1, wall: 2, opposite: 0, name: 'down' },
  { dx: -1, dy: 0, wall: 3, opposite: 1, name: 'left' },
];
export const cellIndex = (maze, x, y) => y * maze.cols + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

export function generateMaze(cols, rows, rng) {
  const cells = Array.from({ length: cols * rows }, () => ({ walls: [true, true, true, true], seen: false }));
  const maze = { cols, rows, cells };
  const stack = [{ x: 0, y: 0 }];
  cells[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = shuffled(rng, DIRS).filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return inBounds(maze, nx, ny) && !cells[cellIndex(maze, nx, ny)].seen;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[0];
    const nx = cur.x + d.dx, ny = cur.y + d.dy;
    cells[cellIndex(maze, cur.x, cur.y)].walls[d.wall] = false;
    cells[cellIndex(maze, nx, ny)].walls[d.opposite] = false;
    cells[cellIndex(maze, nx, ny)].seen = true;
    stack.push({ x: nx, y: ny });
  }
  // Braid: remove ~9% of remaining interior walls -> loops, shortcuts, dead ends you choose.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    for (const d of [DIRS[1], DIRS[2]]) {
      const nx = x + d.dx, ny = y + d.dy;
      if (!inBounds(maze, nx, ny)) continue;
      const cell = cells[cellIndex(maze, x, y)];
      if (cell.walls[d.wall] && rng() < 0.09) {
        cell.walls[d.wall] = false;
        cells[cellIndex(maze, nx, ny)].walls[d.opposite] = false;
      }
    }
  }
  for (const c of cells) delete c.seen;
  return maze;
}

// Neighbours reachable through open walls. `blocked` (optional Set of "x,y")
// holds locked-door cells: patrols and pathfinding treat them as solid.
export function openNeighbours(maze, x, y, blocked) {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(nx + ',' + ny)) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

export function bfsDistances(maze, start, blocked) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] === -1) { dist[i] = dist[cellIndex(maze, cur.x, cur.y)] + 1; queue.push(n); }
    }
  }
  return dist;
}

// Shortest cell path start->goal (inclusive), or null when unreachable.
export function findPath(maze, start, goal, blocked) {
  const prev = new Map();
  const queue = [start];
  const seen = new Set([start.x + ',' + start.y]);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === goal.x && cur.y === goal.y) {
      const path = [cur];
      let key = cur.x + ',' + cur.y;
      while (prev.has(key)) { const p = prev.get(key); path.unshift(p); key = p.x + ',' + p.y; }
      return path;
    }
    for (const n of openNeighbours(maze, cur.x, cur.y, blocked)) {
      const key = n.x + ',' + n.y;
      if (!seen.has(key)) { seen.add(key); prev.set(key, cur); queue.push({ x: n.x, y: n.y }); }
    }
  }
  return null;
}

export function farthestCell(maze, start, blocked) {
  const dist = bfsDistances(maze, start, blocked);
  let best = start, bestD = -1;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const d = dist[cellIndex(maze, x, y)];
    if (d > bestD) { bestD = d; best = { x, y }; }
  }
  return { cell: best, distance: bestD, dist };
}

// Dead ends (one open wall) — where keys, oil and chalk rewards like to hide.
export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const open = maze.cells[cellIndex(maze, x, y)].walls.filter((w) => !w).length;
    if (open === 1 && !(x === 0 && y === 0)) out.push({ x, y });
  }
  return out;
}
export function randomCell(rng, maze) { return { x: randInt(rng, maze.cols), y: randInt(rng, maze.rows) }; }
