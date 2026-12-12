// world.js — game state and rules: lantern keeper, oil, keys & locked gates,
// chalk, flares, thorn traps and shadow patrols. Rendering reads this; input nudges it.
import { levelSpec, TUNING } from './config.js';
import { makeRng, shuffled } from './random.js';
import { generateMaze, findPath, farthestCell, bfsDistances, deadEnds, openNeighbours, cellIndex, DIRS } from './maze-gen.js';

const key = (x, y) => x + ',' + y;

export function createWorld(seed, level, carry) {
  const spec = levelSpec(level);
  const rng = makeRng(seed + ':level:' + level);
  const maze = generateMaze(spec.cols, spec.rows, rng);
  const start = { x: 0, y: spec.rows - 1 };
  const { cell: exit, dist } = farthestCell(maze, start);
  const solution = findPath(maze, start, exit) || [start, exit];

  // Locked gates sit ON the solution route; each key hides in a dead end that
  // is reachable before that gate — so the detour is forced, never impossible.
  const doors = new Map();
  const pickups = new Map();
  const used = new Set([key(start.x, start.y), key(exit.x, exit.y)]);
  const ends = shuffled(rng, deadEnds(maze));
  for (let i = 0; i < spec.doors; i++) {
    // Prefer a gate cell that truly cuts the route (no braid-loop bypass):
    // scan solution cells nearest the target fraction for one whose removal
    // leaves no start->exit path. Fall back to the nearest free cell.
    const frac = 0.42 + i * 0.3;
    const candidates = solution
      .map((c, idx) => ({ c, off: Math.abs(idx / solution.length - frac) }))
      .filter(({ c }) => !used.has(key(c.x, c.y)))
      .sort((a, b) => a.off - b.off);
    let at = null;
    for (const { c } of candidates) {
      if (findPath(maze, start, exit, new Set([key(c.x, c.y)]))) continue;
      // A cut beside the start would strand its key: require a real region.
      const reach = bfsDistances(maze, start, new Set([key(c.x, c.y)]));
      if (reach.filter((d) => d >= 0).length >= maze.cols * maze.rows * 0.2) { at = c; break; }
    }
    if (!at) at = candidates[0]?.c;
    if (!at) continue;
    doors.set(key(at.x, at.y), { x: at.x, y: at.y, open: false });
    used.add(key(at.x, at.y));
  }
  // Keys after all gates: key i must be reachable with earlier gates open
  // and gates i.. shut — dead ends first, then any reachable cell.
  const doorList = [...doors.values()];
  for (let i = 0; i < doorList.length; i++) {
    const blocked = new Set(doorList.slice(i).map((d) => key(d.x, d.y)));
    const reach = bfsDistances(maze, start, blocked);
    const reachable = (c) => !used.has(key(c.x, c.y)) && reach[cellIndex(maze, c.x, c.y)] > 4;
    let spot = ends.find(reachable);
    if (!spot) {
      const cells = [];
      for (let y = 0; y < spec.rows; y++) for (let x = 0; x < spec.cols; x++) cells.push({ x, y });
      spot = shuffled(rng, cells).find(reachable)
        || cells.find((c) => !used.has(key(c.x, c.y)) && reach[cellIndex(maze, c.x, c.y)] >= 0);
    }
    if (spot) { pickups.set(key(spot.x, spot.y), { x: spot.x, y: spot.y, type: 'key' }); used.add(key(spot.x, spot.y)); }
  }
  // Rewards in dead ends: oil, a flare, chalk — exploring pays.
  const rewardTypes = ['oil', 'oil', 'flare', 'chalk', 'oil'];
  for (const type of rewardTypes) {
    const spot = ends.find((c) => !used.has(key(c.x, c.y)));
    if (spot) { pickups.set(key(spot.x, spot.y), { x: spot.x, y: spot.y, type }); used.add(key(spot.x, spot.y)); }
  }
  // Thorn traps: wrong turns and shortcuts both can bite.
  const traps = new Set();
  let guard = 0;
  while (traps.size < spec.traps && guard++ < 400) {
    const x = Math.floor(rng() * spec.cols), y = Math.floor(rng() * spec.rows);
    if (used.has(key(x, y)) || dist[cellIndex(maze, x, y)] < 5) continue;
    traps.add(key(x, y)); used.add(key(x, y));
  }
  // Shadow patrols spawn far from the keeper.
  const patrols = [];
  guard = 0;
  while (patrols.length < spec.patrols && guard++ < 600) {
    const x = Math.floor(rng() * spec.cols), y = Math.floor(rng() * spec.rows);
    if (used.has(key(x, y)) || dist[cellIndex(maze, x, y)] < solution.length * 0.45) continue;
    if (patrols.some((p) => Math.abs(p.cx - x) + Math.abs(p.cy - y) < 6)) continue;
    patrols.push({ cx: x, cy: y, px: x, py: y, tx: x, ty: y, wait: rng() * 0.8, phase: rng() * 6.28 });
    used.add(key(x, y));
  }

  const world = {
    seed, level, spec, maze, start, exit, solution, doors, pickups, traps, patrols, rng,
    player: { cx: start.x, cy: start.y, px: start.x, py: start.y, tx: start.x, ty: start.y, facing: 'right', moving: false },
    queuedDir: null, clickPath: [],
    visited: new Set([key(start.x, start.y)]),
    trail: [{ ...start }],
    chalkMarks: new Set(),
    time: 0, steps: 0, oil: spec.oil,
    keysHeld: 0, chalkLeft: TUNING.startChalk, flares: TUNING.startFlares, flareT: 0,
    status: 'play', message: 'Find the glowing EXIT gate', messageT: 4,
    invulnT: 0, hurtT: 0, bumpT: 0, winT: 0,
    totalTime: carry?.totalTime || 0, totalSteps: carry?.totalSteps || 0, levelsCleared: carry?.levelsCleared || 0,
    events: [],
  };
  return world;
}

export function closedDoorSet(world) {
  return new Set([...world.doors.values()].filter((d) => !d.open).map((d) => key(d.x, d.y)));
}
function say(world, text, seconds = 2.6) { world.message = text; world.messageT = seconds; }
function emit(world, name) { world.events.push(name); }

// Attempt one grid step. Returns true when the keeper actually sets off.
export function tryMove(world, dirName) {
  if (world.status !== 'play') return false;
  const p = world.player;
  if (p.moving) { world.queuedDir = dirName; return false; }
  const dir = DIRS.find((d) => d.name === dirName);
  const cell = world.maze.cells[cellIndex(world.maze, p.cx, p.cy)];
  p.facing = dirName;
  if (cell.walls[dir.wall]) { world.bumpT = 0.18; emit(world, 'bump'); return false; }
  const nx = p.cx + dir.dx, ny = p.cy + dir.dy;
  const door = world.doors.get(key(nx, ny));
  if (door && !door.open) {
    if (world.keysHeld > 0) {
      world.keysHeld--; door.open = true;
      say(world, 'Key turns — gate open!'); emit(world, 'unlock');
    } else {
      say(world, 'LOCKED GATE — find a golden key'); world.bumpT = 0.25; emit(world, 'locked');
      return false;
    }
  }
  p.tx = nx; p.ty = ny; p.moving = true;
  return true;
}

export function useChalk(world) {
  if (world.status !== 'play') return;
  const k = key(world.player.cx, world.player.cy);
  if (world.chalkMarks.has(k)) { world.chalkMarks.delete(k); say(world, 'Chalk mark wiped'); return; }
  if (world.chalkLeft <= 0) { say(world, 'No chalk left — find a chalk bundle'); emit(world, 'locked'); return; }
  world.chalkLeft--; world.chalkMarks.add(k);
  say(world, 'Chalk arrow marked (' + world.chalkLeft + ' left)'); emit(world, 'chalk');
}

export function useFlare(world) {
  if (world.status !== 'play') return;
  if (world.flares <= 0) { say(world, 'No flares left'); emit(world, 'locked'); return; }
  world.flares--; world.flareT = TUNING.flareSeconds;
  // A flare also inks the revealed cells onto the minimap.
  const p = world.player, r = Math.ceil(TUNING.flareRadiusCells);
  for (let y = p.cy - r; y <= p.cy + r; y++) for (let x = p.cx - r; x <= p.cx + r; x++) {
    if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) continue;
    if (Math.hypot(x - p.cx, y - p.cy) <= TUNING.flareRadiusCells) world.visited.add(key(x, y));
  }
  say(world, 'Flare lit — the map remembers this light'); emit(world, 'flare');
}

function arriveAtCell(world) {
  const p = world.player;
  p.cx = p.tx; p.cy = p.ty; p.px = p.cx; p.py = p.cy; p.moving = false;
  world.steps++; world.oil -= TUNING.oilPerStep;
  world.visited.add(key(p.cx, p.cy));
  // The lantern inks what it can see: open neighbours join the minimap too.
  for (const n of openNeighbours(world.maze, p.cx, p.cy, closedDoorSet(world))) world.visited.add(key(n.x, n.y));
  world.trail.push({ x: p.cx, y: p.cy });
  if (world.trail.length > 240) world.trail.shift();
  emit(world, 'step');
  const pickup = world.pickups.get(key(p.cx, p.cy));
  if (pickup) {
    world.pickups.delete(key(p.cx, p.cy));
    if (pickup.type === 'key') { world.keysHeld++; say(world, 'Golden key! A locked gate will open'); emit(world, 'key'); }
    if (pickup.type === 'oil') { world.oil = Math.min(100, world.oil + TUNING.oilPickup); say(world, '+Oil — lantern burns brighter'); emit(world, 'oil'); }
    if (pickup.type === 'flare') { world.flares++; say(world, '+1 flare (F)'); emit(world, 'oil'); }
    if (pickup.type === 'chalk') { world.chalkLeft += 8; say(world, '+8 chalk (C)'); emit(world, 'oil'); }
  }
  if (world.traps.has(key(p.cx, p.cy))) {
    world.traps.delete(key(p.cx, p.cy));
    world.oil -= TUNING.trapOilCost; world.hurtT = 0.5;
    say(world, 'Thorns! Oil spilled (-' + TUNING.trapOilCost + ')'); emit(world, 'trap');
  }
  if (p.cx === world.exit.x && p.cy === world.exit.y) {
    world.status = 'won'; world.winT = 0;
    world.totalTime += world.time; world.totalSteps += world.steps; world.levelsCleared++;
    say(world, 'EXIT REACHED!', 99); emit(world, 'win');
    return;
  }
  if (world.queuedDir) { const d = world.queuedDir; world.queuedDir = null; tryMove(world, d); }
  else if (world.clickPath.length) followClickPath(world);
}

export function setClickTarget(world, cell) {
  if (world.status !== 'play') return;
  const path = findPath(world.maze, { x: world.player.cx, y: world.player.cy }, cell, closedDoorSet(world));
  if (!path || path.length < 2) { if (cell) say(world, 'No open route there (locked?)'); return; }
  world.clickPath = path.slice(1);
  if (!world.player.moving) followClickPath(world);
}
function followClickPath(world) {
  const next = world.clickPath.shift();
  if (!next) return;
  const p = world.player;
  const dir = DIRS.find((d) => p.cx + d.dx === next.x && p.cy + d.dy === next.y);
  if (dir) tryMove(world, dir.name);
}

function updatePatrol(world, patrol, dt) {
  const dx = patrol.tx - patrol.px, dy = patrol.ty - patrol.py;
  const distLeft = Math.hypot(dx, dy);
  if (distLeft > 0.001) {
    const step = Math.min(distLeft, TUNING.patrolCellsPerSecond * dt);
    patrol.px += (dx / distLeft) * step; patrol.py += (dy / distLeft) * step;
    if (Math.hypot(patrol.tx - patrol.px, patrol.ty - patrol.py) < 0.02) {
      patrol.cx = patrol.tx; patrol.cy = patrol.ty; patrol.px = patrol.cx; patrol.py = patrol.cy;
      patrol.wait = 0.25 + world.rng() * 0.5;
    }
    return;
  }
  patrol.wait -= dt;
  if (patrol.wait > 0) return;
  // Shadows mostly stalk the keeper by BFS, sometimes drift — readable, escapable.
  let next = null;
  if (world.rng() < 0.68) {
    const path = findPath(world.maze, { x: patrol.cx, y: patrol.cy }, { x: world.player.cx, y: world.player.cy }, closedDoorSet(world));
    if (path && path.length > 1) next = path[1];
  }
  if (!next) {
    const options = openNeighbours(world.maze, patrol.cx, patrol.cy, closedDoorSet(world));
    if (options.length) next = options[Math.floor(world.rng() * options.length)];
  }
  if (next) { patrol.tx = next.x; patrol.ty = next.y; }
}

export function updateWorld(world, dt) {
  world.messageT = Math.max(0, world.messageT - dt);
  world.hurtT = Math.max(0, world.hurtT - dt);
  world.bumpT = Math.max(0, world.bumpT - dt);
  world.invulnT = Math.max(0, world.invulnT - dt);
  world.flareT = Math.max(0, world.flareT - dt);
  if (world.status === 'won') { world.winT += dt; return; }
  if (world.status !== 'play') return;
  world.time += dt;
  world.oil -= TUNING.oilDrainPerSecond * dt;
  const p = world.player;
  if (p.moving) {
    const dx = p.tx - p.px, dy = p.ty - p.py;
    const distLeft = Math.hypot(dx, dy);
    const step = TUNING.playerCellsPerSecond * dt;
    if (step >= distLeft) arriveAtCell(world);
    else { p.px += (dx / distLeft) * step; p.py += (dy / distLeft) * step; }
  }
  for (const patrol of world.patrols) updatePatrol(world, patrol, dt);
  for (const patrol of world.patrols) {
    if (world.invulnT <= 0 && Math.hypot(patrol.px - p.px, patrol.py - p.py) < 0.5) {
      world.oil -= TUNING.shadowOilCost; world.hurtT = 0.6; world.invulnT = 2.2;
      say(world, 'A shadow snuffed your lantern! (-' + TUNING.shadowOilCost + ' oil)');
      emit(world, 'shadow');
      // The shadow melts back to a far corner — a cost, not a death spiral.
      const far = farthestCell(world.maze, { x: p.cx, y: p.cy }, closedDoorSet(world)).cell;
      patrol.cx = patrol.tx = patrol.px = far.x; patrol.cy = patrol.ty = patrol.py = far.y; patrol.wait = 1.2;
    }
  }
  if (world.oil <= 0 && world.status === 'play') {
    world.oil = 0; world.status = 'dark';
    say(world, 'The lantern died...', 99); emit(world, 'dark');
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}
