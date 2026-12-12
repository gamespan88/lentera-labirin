// shots.js — deterministic ?shot= staging for screenshots: real mid-run states
// (walked trail, filled minimap, spent oil), never a posed title screen.
import { createWorld, closedDoorSet } from './world.js';
import { openNeighbours, findPath } from './maze-gen.js';

const key = (x, y) => x + ',' + y;

// Walk the keeper along the solution route, inking the minimap and trail,
// with a few explored side-branches so the map looks honestly earned.
function walkAlong(world, fraction) {
  const path = world.solution;
  const upto = Math.max(1, Math.min(path.length - 1, Math.floor(path.length * fraction)));
  world.trail = path.slice(0, upto + 1).map((c) => ({ ...c }));
  for (let i = 0; i <= upto; i++) {
    world.visited.add(key(path[i].x, path[i].y));
    // Lantern-sight inking along the whole walked route, plus explored branches.
    for (const n of openNeighbours(world.maze, path[i].x, path[i].y, closedDoorSet(world))) {
      world.visited.add(key(n.x, n.y));
      for (const m of openNeighbours(world.maze, n.x, n.y, closedDoorSet(world))) world.visited.add(key(m.x, m.y));
    }
  }
  const at = path[upto];
  Object.assign(world.player, { cx: at.x, cy: at.y, px: at.x, py: at.y, tx: at.x, ty: at.y, moving: false, facing: 'right' });
  world.steps = upto + Math.floor(upto * 0.35);
  world.time = upto * 1.55;
  return upto;
}

function placePatrolNear(world, index, aheadCells) {
  const path = world.solution;
  const at = world.player;
  const idx = path.findIndex((c) => c.x === at.cx && c.y === at.cy);
  const spot = path[Math.min(path.length - 2, Math.max(0, idx + aheadCells))] || path[path.length - 2];
  const patrol = world.patrols[index % world.patrols.length];
  if (patrol && spot) Object.assign(patrol, { cx: spot.x, cy: spot.y, px: spot.x, py: spot.y, tx: spot.x, ty: spot.y, wait: 999 });
}

export function stageShot(shot, seed) {
  if (shot === 'cover') {
    const world = createWorld(seed, 2);
    walkAlong(world, 0.5);
    world.oil = 71; world.keysHeld = 1; world.chalkLeft = 11; world.flares = 2;
    world.chalkMarks = new Set(world.trail.filter((_, i) => i % 7 === 3).map((c) => key(c.x, c.y)));
    placePatrolNear(world, 0, 5);
    world.message = 'Shadow patrol ahead — chalk your turns, mind the oil!';
    world.messageT = 99;
    return world;
  }
  if (shot === 'tools') {
    const world = createWorld(seed, 3); // Thorn Arcade pink — a different palette from the cover
    const door = [...world.doors.values()][0];
    const doorIdx = door ? world.solution.findIndex((c) => c.x === door.x && c.y === door.y) : -1;
    walkAlong(world, doorIdx > 4 ? (doorIdx - 2) / world.solution.length : 0.34);
    world.oil = 64; world.keysHeld = 0; world.chalkLeft = 9; world.flares = 2;
    world.flareT = 4.6; // flare ring lit, minimap inked by its light (as useFlare does)
    for (let y = world.player.cy - 7; y <= world.player.cy + 7; y++)
      for (let x = world.player.cx - 7; x <= world.player.cx + 7; x++)
        if (x >= 0 && y >= 0 && x < world.maze.cols && y < world.maze.rows
          && Math.hypot(x - world.player.cx, y - world.player.cy) <= 6.5) world.visited.add(key(x, y));
    world.chalkMarks = new Set(world.trail.filter((_, i) => i % 5 === 2).map((c) => key(c.x, c.y)));
    placePatrolNear(world, 1, -6);
    world.message = 'Flare lit! Locked gate ahead — golden key first';
    world.messageT = 99;
    return world;
  }
  if (shot === 'deep') {
    const world = createWorld(seed, 4);
    walkAlong(world, 0.76); // deep run: most of the route earned, map well filled
    // The key detour was really walked: ink the route to a golden key too.
    const keyPickup = [...world.pickups.values()].find((p) => p.type === 'key');
    if (keyPickup) {
      const detour = findPath(world.maze, world.start, keyPickup) || [];
      for (const c of detour) {
        world.visited.add(key(c.x, c.y));
        for (const n of openNeighbours(world.maze, c.x, c.y, closedDoorSet(world))) world.visited.add(key(n.x, n.y));
      }
      world.pickups.delete(key(keyPickup.x, keyPickup.y));
    }
    world.oil = 41; world.keysHeld = 1; world.chalkLeft = 6; world.flares = 1;
    world.chalkMarks = new Set(world.trail.filter((_, i) => i % 8 === 4).map((c) => key(c.x, c.y)));
    placePatrolNear(world, 0, 6);
    placePatrolNear(world, 1, -7);
    world.message = 'Violet Deep — denser maze, four shadows hunting';
    world.messageT = 99;
    return world;
  }
  if (shot === 'win') {
    const world = createWorld(seed, 5); // Midnight Vault blue — the biggest maze, cleared
    walkAlong(world, 1);
    Object.assign(world.player, { cx: world.exit.x, cy: world.exit.y, px: world.exit.x, py: world.exit.y, tx: world.exit.x, ty: world.exit.y });
    world.visited.add(key(world.exit.x, world.exit.y));
    for (const door of world.doors.values()) door.open = true;
    world.oil = 47; world.keysHeld = 0; world.chalkLeft = 5; world.flares = 1;
    world.status = 'won'; world.winT = 1;
    world.messageT = 0;
    return world;
  }
  return null;
}
