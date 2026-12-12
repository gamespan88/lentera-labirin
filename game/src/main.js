// main.js — boot, game loop, level flow. Lentera Labirin: guide the lantern
// keeper through seeded mazes to the EXIT before the oil runs out.
import { VIEW } from './config.js';
import { createWorld, updateWorld, tryMove, useChalk, useFlare, setClickTarget } from './world.js';
import { drawBoard, boardGeometry } from './render.js';
import { drawHud, drawSidePanel, drawOverlay } from './hud.js';
import { drawMinimap } from './minimap.js';
import { createInput } from './input.js';
import { unlockAudio, playEvent } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'lentera-1';
const shot = params.get('shot');

let world = (shot && stageShot(shot, seed)) || createWorld(seed, 1);
const statusEl = document.getElementById('status');

function restartLevel() {
  const carry = { totalTime: world.totalTime, totalSteps: world.totalSteps, levelsCleared: world.levelsCleared };
  world = createWorld(seed, world.level, carry);
}
function nextLevel() {
  const carry = { totalTime: world.totalTime, totalSteps: world.totalSteps, levelsCleared: world.levelsCleared };
  world = createWorld(seed, world.level + 1, carry);
}

const input = createInput(canvas, {
  onDirection(dir) { world.clickPath = []; tryMove(world, dir); },
  onChalk() { useChalk(world); },
  onFlare() { useFlare(world); },
  onRestart() { restartLevel(); },
  onConfirm() { if (world.status === 'won') nextLevel(); else if (world.status === 'dark') restartLevel(); },
  onAnyKey() { unlockAudio(); },
  onClick(x, y) {
    if (world.status === 'won') { nextLevel(); return; }
    if (world.status === 'dark') { restartLevel(); return; }
    const geo = boardGeometry(world.maze);
    const cx = Math.floor((x - geo.ox) / geo.cell);
    const cy = Math.floor((y - geo.oy) / geo.cell);
    if (cx >= 0 && cy >= 0 && cx < world.maze.cols && cy < world.maze.rows) setClickTarget(world, { x: cx, y: cy });
  },
});

// Small read-only hook for automated playtests (state snapshot, no cheats).
window.__lentera = {
  snapshot: () => ({
    level: world.level, status: world.status, steps: world.steps,
    player: { x: world.player.cx, y: world.player.cy, moving: world.player.moving },
    exit: { ...world.exit }, oil: Math.round(world.oil), keys: world.keysHeld,
    visited: world.visited.size,
  }),
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    const held = input.heldDirection();
    if (held && !world.player.moving && world.status === 'play') tryMove(world, held);
    updateWorld(world, dt);
    for (const event of world.events.splice(0)) playEvent(event);
    statusEl.textContent = 'Level ' + world.level + ', ' + world.steps + ' steps, oil ' + Math.ceil(world.oil) + ' percent. ' + world.message;
  }
  ctx.save();
  if (world.bumpT > 0 && !shot) ctx.translate(Math.sin(now / 18) * world.bumpT * 14, 0);
  drawHud(ctx, world, now);
  drawBoard(ctx, world, now);
  drawMinimap(ctx, world);
  drawSidePanel(ctx, world, now);
  drawOverlay(ctx, world);
  ctx.restore();
  requestAnimationFrame(frame);
}
canvas.width = VIEW.width; canvas.height = VIEW.height;
requestAnimationFrame(frame);
