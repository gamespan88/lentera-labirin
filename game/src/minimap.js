// minimap.js — the map that fills as you go: only visited (or flare-lit) cells
// are inked, with chalk marks, locked gates, the keeper and the EXIT.
import { PANEL, paletteFor } from './config.js';
import { cellIndex } from './maze-gen.js';
import { roundRect } from './render.js';

export const MINIMAP = { x: PANEL.x + 14, y: PANEL.y + 42, w: PANEL.w - 28, h: 252 };

export function drawMinimap(ctx, world) {
  const pal = paletteFor(world.level);
  const { maze } = world;
  ctx.fillStyle = 'rgba(10,14,30,0.92)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, 316, 14); ctx.fill();
  ctx.strokeStyle = pal.wallDark; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('MAP — fills as you walk', PANEL.x + 16, PANEL.y + 22);
  const pct = Math.round((world.visited.size / (maze.cols * maze.rows)) * 100);
  ctx.textAlign = 'right'; ctx.fillStyle = pal.accent;
  ctx.fillText(pct + '%', PANEL.x + PANEL.w - 16, PANEL.y + 22);

  const cell = Math.min(MINIMAP.w / maze.cols, MINIMAP.h / maze.rows);
  const ox = MINIMAP.x + (MINIMAP.w - cell * maze.cols) / 2;
  const oy = MINIMAP.y + (MINIMAP.h - cell * maze.rows) / 2;
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(ox - 3, oy - 3, cell * maze.cols + 6, cell * maze.rows + 6);
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!world.visited.has(x + ',' + y)) continue;
    ctx.fillStyle = (x + y) % 2 ? '#2b3a6e' : '#24325e';
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
  }
  // Walls of visited cells only — unexplored maze stays blank.
  ctx.strokeStyle = pal.wall; ctx.lineWidth = Math.max(1.1, cell * 0.16); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!world.visited.has(x + ',' + y)) continue;
    const c = maze.cells[cellIndex(maze, x, y)];
    const x0 = ox + x * cell, y0 = oy + y * cell, x1 = x0 + cell, y1 = y0 + cell;
    if (c.walls[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
    if (c.walls[1]) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
    if (c.walls[2]) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
    if (c.walls[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
  }
  ctx.stroke();
  for (const mark of world.chalkMarks) {
    const [x, y] = mark.split(',').map(Number);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, Math.max(1.8, cell * 0.2), 0, 6.29); ctx.fill();
  }
  for (const door of world.doors.values()) {
    if (!world.visited.has(door.x + ',' + door.y) && !door.open) continue;
    ctx.fillStyle = door.open ? '#7ee787' : '#ff9f43';
    ctx.fillRect(ox + door.x * cell + 1, oy + door.y * cell + 1, cell - 2, cell - 2);
  }
  // EXIT is always charted — the hunt is the route, not the destination.
  const ex = ox + (world.exit.x + 0.5) * cell, ey = oy + (world.exit.y + 0.5) * cell;
  ctx.fillStyle = '#2fe08a';
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, cell * 0.42), 0, 6.29); ctx.fill();
  ctx.fillStyle = '#06351f'; ctx.font = '900 ' + Math.max(8, cell * 0.62) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('E', ex, ey + 0.5);
  // Keeper dot with white ring.
  const px = ox + (world.player.px + 0.5) * cell, py = oy + (world.player.py + 0.5) * cell;
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.6, cell * 0.38), 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
}
