// minimap.js — the map that fills as you go: a faint charted outline of the
// whole maze, with explored cells inked bright where you walked or flared.
// Chalk marks, locked gates, the keeper and the EXIT ride on top.
import { PANEL, paletteFor } from './config.js';
import { cellIndex } from './maze-gen.js';
import { roundRect } from './render.js';

export const MINIMAP = { x: PANEL.x + 14, y: PANEL.y + 42, w: PANEL.w - 28, h: 228 };

function wallPath(ctx, maze, ox, oy, cell, onlyVisited, visited) {
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (onlyVisited && !visited.has(x + ',' + y)) continue;
    const c = maze.cells[cellIndex(maze, x, y)];
    const x0 = ox + x * cell, y0 = oy + y * cell, x1 = x0 + cell, y1 = y0 + cell;
    if (c.walls[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
    if (c.walls[1]) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
    if (c.walls[2]) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
    if (c.walls[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
  }
  ctx.stroke();
}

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
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(pct + '%', PANEL.x + PANEL.w - 16, PANEL.y + 22);

  const cell = Math.min(MINIMAP.w / maze.cols, MINIMAP.h / maze.rows);
  const ox = MINIMAP.x + (MINIMAP.w - cell * maze.cols) / 2;
  const oy = MINIMAP.y + (MINIMAP.h - cell * maze.rows) / 2;
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(ox - 3, oy - 3, cell * maze.cols + 6, cell * maze.rows + 6);
  // Charted outline: the whole maze ghosted, so unexplored ground still
  // shows the shape of the hunt instead of an empty black box.
  ctx.fillStyle = '#101a38';
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);
  ctx.strokeStyle = pal.wall; ctx.globalAlpha = 0.22;
  ctx.lineWidth = Math.max(0.8, cell * 0.1); ctx.lineCap = 'round';
  wallPath(ctx, maze, ox, oy, cell, false, world.visited);
  ctx.globalAlpha = 1;
  // Explored cells inked bright — this is the fill the player earns.
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!world.visited.has(x + ',' + y)) continue;
    ctx.fillStyle = (x + y) % 2 ? '#3a56a8' : '#304a94';
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
  }
  ctx.strokeStyle = pal.wall; ctx.lineWidth = Math.max(1.3, cell * 0.2); ctx.lineCap = 'round';
  wallPath(ctx, maze, ox, oy, cell, true, world.visited);
  // Walked trail dots, so the earned route reads as one bright thread.
  ctx.fillStyle = '#ffd166';
  for (const t of world.trail) {
    ctx.beginPath();
    ctx.arc(ox + (t.x + 0.5) * cell, oy + (t.y + 0.5) * cell, Math.max(1.2, cell * 0.14), 0, 6.29);
    ctx.fill();
  }
  for (const mark of world.chalkMarks) {
    const [x, y] = mark.split(',').map(Number);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, Math.max(2.2, cell * 0.24), 0, 6.29); ctx.fill();
  }
  for (const door of world.doors.values()) {
    ctx.fillStyle = door.open ? '#7ee787' : '#ff9f43';
    ctx.fillRect(ox + door.x * cell + 0.5, oy + door.y * cell + 0.5, cell - 1, cell - 1);
    ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 1; ctx.strokeRect(ox + door.x * cell + 0.5, oy + door.y * cell + 0.5, cell - 1, cell - 1);
  }
  // EXIT is always charted — the hunt is the route, not the destination.
  const ex = ox + (world.exit.x + 0.5) * cell, ey = oy + (world.exit.y + 0.5) * cell;
  ctx.strokeStyle = 'rgba(47,224,138,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(7, cell * 0.66), 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#2fe08a';
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(5.5, cell * 0.5), 0, 6.29); ctx.fill();
  ctx.fillStyle = '#06351f'; ctx.font = '900 ' + Math.max(9, cell * 0.72) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('E', ex, ey + 0.5);
  // Keeper dot with white ring, oversized so it survives thumbnail size.
  const px = ox + (world.player.px + 0.5) * cell, py = oy + (world.player.py + 0.5) * cell;
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath(); ctx.arc(px, py, Math.max(5, cell * 0.48), 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
  // Legend + fill bar: the panel bottom carries real state, not empty space.
  const ly = PANEL.y + 316 - 24;
  ctx.textAlign = 'left'; ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#3a56a8'; ctx.fillRect(PANEL.x + 16, ly - 6, 12, 12);
  ctx.fillStyle = '#c8d4f2'; ctx.fillText('explored', PANEL.x + 33, ly);
  ctx.strokeStyle = pal.wall; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x + 104, ly - 6, 12, 12); ctx.globalAlpha = 1;
  ctx.fillStyle = '#c8d4f2'; ctx.fillText('charted', PANEL.x + 121, ly);
  ctx.fillStyle = '#ff9f43'; ctx.fillRect(PANEL.x + 182, ly - 6, 12, 12);
  ctx.fillStyle = '#c8d4f2'; ctx.fillText('gate', PANEL.x + 199, ly);
  ctx.fillStyle = '#26304f';
  roundRect(ctx, PANEL.x + 240, ly - 6, 102, 12, 6); ctx.fill();
  ctx.fillStyle = pal.accent;
  if (pct > 2) { roundRect(ctx, PANEL.x + 240, ly - 6, Math.max(10, pct / 100 * 102), 12, 6); ctx.fill(); }
}
