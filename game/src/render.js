// render.js — the maze board: floors, glowing walls, trail, gates, pickups,
// thorn traps, shadow patrols, the lantern keeper and lantern fog-of-war.
import { BOARD, paletteFor, TUNING } from './config.js';
import { cellIndex } from './maze-gen.js';

export function boardGeometry(maze) {
  const cell = Math.min(BOARD.w / maze.cols, BOARD.h / maze.rows);
  return {
    cell,
    ox: BOARD.x + (BOARD.w - cell * maze.cols) / 2,
    oy: BOARD.y + (BOARD.h - cell * maze.rows) / 2,
  };
}
export const cellCenter = (geo, x, y) => ({ x: geo.ox + (x + 0.5) * geo.cell, y: geo.oy + (y + 0.5) * geo.cell });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawExitGate(ctx, world, geo, now) {
  const c = cellCenter(geo, world.exit.x, world.exit.y), s = geo.cell;
  const pulse = 0.75 + Math.sin(now / 280) * 0.25;
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * 2.6);
  glow.addColorStop(0, 'rgba(80,255,170,' + 0.7 * pulse + ')');
  glow.addColorStop(1, 'rgba(80,255,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - s * 2.6, c.y - s * 2.6, s * 5.2, s * 5.2);
  // Beacon beam + pulsing floor ring: the goal reads across the whole board.
  const beam = ctx.createLinearGradient(c.x, c.y - s * 2.2, c.x, c.y);
  beam.addColorStop(0, 'rgba(120,255,190,0)');
  beam.addColorStop(1, 'rgba(120,255,190,' + 0.34 * pulse + ')');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(c.x - s * 0.16, c.y - s * 2.2); ctx.lineTo(c.x + s * 0.16, c.y - s * 2.2);
  ctx.lineTo(c.x + s * 0.52, c.y + s * 0.4); ctx.lineTo(c.x - s * 0.52, c.y + s * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(80,255,170,' + 0.85 * pulse + ')';
  ctx.lineWidth = Math.max(2.4, s * 0.09);
  ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.42, s * (0.52 + pulse * 0.14), s * 0.2, 0, 0, 6.29); ctx.stroke();
  // Stone arch with a green-gold door of light, oversized past its cell.
  ctx.fillStyle = '#0e5c3a';
  roundRect(ctx, c.x - s * 0.52, c.y - s * 0.62, s * 1.04, s * 1.2, s * 0.42); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2.4, s * 0.08); ctx.stroke();
  const doorGrad = ctx.createLinearGradient(c.x, c.y - s / 2, c.x, c.y + s / 2);
  doorGrad.addColorStop(0, '#eafff2'); doorGrad.addColorStop(0.55, '#2fe08a'); doorGrad.addColorStop(1, '#0d9e5f');
  ctx.fillStyle = doorGrad;
  roundRect(ctx, c.x - s * 0.38, c.y - s * 0.5, s * 0.76, s * 1.08, s * 0.34); ctx.fill();
  ctx.strokeStyle = '#fff2b0'; ctx.lineWidth = Math.max(2, s * 0.06);
  roundRect(ctx, c.x - s * 0.38, c.y - s * 0.5, s * 0.76, s * 1.08, s * 0.34); ctx.stroke();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath(); ctx.arc(c.x + s * 0.2, c.y + s * 0.06, Math.max(2.6, s * 0.09), 0, 6.29); ctx.fill();
  // EXIT pill — always findable, even through fog, readable at thumbnail size.
  ctx.font = '900 ' + Math.max(15, s * 0.5) + 'px system-ui, sans-serif';
  const w = ctx.measureText('EXIT').width + 20;
  // Clamp the pill inside the board so an edge EXIT never clips its label.
  const pillX = Math.max(geo.ox + w / 2 + 3, Math.min(geo.ox + geo.cell * world.maze.cols - w / 2 - 3, c.x));
  let pillY = c.y - s * 0.62 - 34;
  if (pillY < geo.oy + 3) pillY = c.y + s * 0.66;
  ctx.fillStyle = '#06351f';
  roundRect(ctx, pillX - w / 2, pillY, w, 27, 12); ctx.fill();
  ctx.strokeStyle = '#2fe08a'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#baffd9'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', pillX, pillY + 14);
}

function drawLockedGate(ctx, door, geo) {
  const c = cellCenter(geo, door.x, door.y), s = geo.cell;
  if (door.open) {
    ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2;
    ctx.strokeRect(c.x - s * 0.4, c.y - s * 0.4, s * 0.8, s * 0.8);
    return;
  }
  ctx.fillStyle = '#5a3418';
  roundRect(ctx, c.x - s * 0.44, c.y - s * 0.44, s * 0.88, s * 0.88, 4); ctx.fill();
  ctx.strokeStyle = '#c98a3d'; ctx.lineWidth = Math.max(2, s * 0.09);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(c.x + i * s * 0.26, c.y - s * 0.42); ctx.lineTo(c.x + i * s * 0.26, c.y + s * 0.42); ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, c.x - s * 0.17, c.y - s * 0.08, s * 0.34, s * 0.3, 3); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2, s * 0.08);
  ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.1, s * 0.13, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#5a3418';
  ctx.beginPath(); ctx.arc(c.x, c.y + s * 0.06, s * 0.06, 0, 6.29); ctx.fill();
}

function drawPickup(ctx, pickup, geo, now) {
  const c = cellCenter(geo, pickup.x, pickup.y), s = geo.cell;
  const bob = Math.sin(now / 320 + pickup.x * 1.7 + pickup.y) * s * 0.05;
  ctx.save(); ctx.translate(c.x, c.y + bob); ctx.scale(1.3, 1.3);
  if (pickup.type === 'key') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2.4, s * 0.11); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-s * 0.14, -s * 0.1, s * 0.17, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.02, s * 0.02); ctx.lineTo(s * 0.3, s * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.18, s * 0.18); ctx.lineTo(s * 0.3, s * 0.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.26, s * 0.26); ctx.lineTo(s * 0.38, s * 0.18); ctx.stroke();
  } else if (pickup.type === 'oil') {
    ctx.fillStyle = '#ff9f43';
    roundRect(ctx, -s * 0.16, -s * 0.08, s * 0.32, s * 0.38, s * 0.1); ctx.fill();
    ctx.fillStyle = '#ffe3b3'; ctx.fillRect(-s * 0.07, -s * 0.26, s * 0.14, s * 0.18);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.08, 0, 6.29); ctx.fill();
  } else if (pickup.type === 'flare') {
    ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = Math.max(3, s * 0.14); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.14, s * 0.3); ctx.lineTo(s * 0.1, -s * 0.12); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(s * 0.16, -s * 0.2, s * 0.13, 0, 6.29); ctx.fill();
  } else {
    ctx.fillStyle = '#f5f7ff';
    ctx.save(); ctx.rotate(-0.6); ctx.fillRect(-s * 0.07, -s * 0.3, s * 0.14, s * 0.6); ctx.restore();
  }
  ctx.restore();
}

function drawKeeper(ctx, world, geo, now) {
  const p = world.player, s = geo.cell;
  const c = cellCenter(geo, p.px, p.py);
  const blink = world.invulnT > 0 && Math.floor(now / 110) % 2 === 0;
  // Lantern light pool under the keeper.
  const light = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * TUNING.lanternRadiusCells);
  light.addColorStop(0, 'rgba(255,205,90,0.34)');
  light.addColorStop(0.55, 'rgba(255,180,70,0.13)');
  light.addColorStop(1, 'rgba(255,180,70,0)');
  ctx.fillStyle = light;
  ctx.fillRect(c.x - s * 5, c.y - s * 5, s * 10, s * 10);
  // Pulsing gold ring + white core dot: the keeper is findable in one glance.
  const ringPulse = 0.72 + Math.sin(now / 300) * 0.28;
  ctx.strokeStyle = 'rgba(255,217,59,' + 0.9 * ringPulse + ')';
  ctx.lineWidth = Math.max(2.6, s * 0.1);
  ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.62, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1.4, s * 0.045);
  ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.72, 0, 6.29); ctx.stroke();
  ctx.save();
  ctx.translate(c.x, c.y + (p.moving ? Math.sin(now / 70) * s * 0.035 : 0));
  ctx.scale(1.48, 1.48); // keeper reads at contact-sheet size, not just full screen
  if (blink) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.36, s * 0.3, s * 0.1, 0, 0, 6.29); ctx.fill();
  // Yellow cloak.
  const cloak = ctx.createLinearGradient(0, -s * 0.42, 0, s * 0.42);
  cloak.addColorStop(0, '#ffd93b'); cloak.addColorStop(1, '#e08a00');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.44);
  ctx.quadraticCurveTo(s * 0.36, -s * 0.1, s * 0.3, s * 0.4);
  ctx.quadraticCurveTo(0, s * 0.5, -s * 0.3, s * 0.4);
  ctx.quadraticCurveTo(-s * 0.36, -s * 0.1, 0, -s * 0.44);
  ctx.fill();
  ctx.strokeStyle = '#8a5600'; ctx.lineWidth = 1.6; ctx.stroke();
  // Hood + face.
  ctx.fillStyle = '#b96a00';
  ctx.beginPath(); ctx.arc(0, -s * 0.24, s * 0.21, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffe0bd';
  ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.14, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2b1c08';
  const look = { up: [0, -2], down: [0, 2], left: [-2.4, 0], right: [2.4, 0] }[p.facing];
  ctx.beginPath(); ctx.arc(-s * 0.05 + look[0], -s * 0.2 + look[1], Math.max(1.4, s * 0.035), 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.05 + look[0], -s * 0.2 + look[1], Math.max(1.4, s * 0.035), 0, 6.29); ctx.fill();
  // Lantern held toward facing.
  const lx = look[0] * s * 0.13, ly = s * 0.14 + look[1] * s * 0.06;
  const flame = ctx.createRadialGradient(lx, ly, 1, lx, ly, s * 0.55);
  flame.addColorStop(0, 'rgba(255,240,180,0.95)'); flame.addColorStop(1, 'rgba(255,170,40,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.arc(lx, ly, s * 0.55, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#5a3a08'; ctx.lineWidth = Math.max(1.6, s * 0.06);
  roundRect(ctx, lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.28, 3); ctx.stroke();
  ctx.fillStyle = '#fff2b0';
  ctx.beginPath(); ctx.arc(lx, ly, s * 0.07, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawShadow(ctx, patrol, geo, now) {
  const s = geo.cell * 1.22, c = cellCenter(geo, patrol.px, patrol.py);
  const wob = Math.sin(now / 240 + patrol.phase) * s * 0.05;
  const aura = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * 1.15);
  aura.addColorStop(0, 'rgba(120,70,255,0.4)'); aura.addColorStop(1, 'rgba(120,70,255,0)');
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.arc(c.x, c.y, s * 1.15, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#12081f';
  ctx.beginPath();
  ctx.moveTo(c.x - s * 0.3, c.y + s * 0.34 + wob);
  ctx.quadraticCurveTo(c.x - s * 0.38, c.y - s * 0.3, c.x, c.y - s * 0.42);
  ctx.quadraticCurveTo(c.x + s * 0.38, c.y - s * 0.3, c.x + s * 0.3, c.y + s * 0.34 - wob);
  ctx.quadraticCurveTo(c.x + s * 0.15, c.y + s * 0.2, c.x, c.y + s * 0.36);
  ctx.quadraticCurveTo(c.x - s * 0.15, c.y + s * 0.2, c.x - s * 0.3, c.y + s * 0.34 + wob);
  ctx.fill();
  ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath(); ctx.arc(c.x - s * 0.11, c.y - s * 0.12, Math.max(1.8, s * 0.05), 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(c.x + s * 0.11, c.y - s * 0.12, Math.max(1.8, s * 0.05), 0, 6.29); ctx.fill();
}

export function drawBoard(ctx, world, now) {
  const pal = paletteFor(world.level);
  const geo = boardGeometry(world.maze);
  const { maze } = world;
  ctx.fillStyle = pal.bg;
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16, 16); ctx.fill();
  ctx.strokeStyle = pal.wallDark; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  roundRect(ctx, geo.ox, geo.oy, geo.cell * maze.cols, geo.cell * maze.rows, 8); ctx.clip();
  // Floors.
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    ctx.fillStyle = (x + y) % 2 ? pal.floorA : pal.floorB;
    ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 1, geo.cell + 1);
  }
  // Footstep trail — where you have already been, fading behind you.
  world.trail.forEach((cell, i) => {
    const c = cellCenter(geo, cell.x, cell.y);
    ctx.fillStyle = 'rgba(255,209,102,' + (0.05 + 0.3 * (i / Math.max(1, world.trail.length))) + ')';
    ctx.beginPath(); ctx.arc(c.x, c.y, geo.cell * 0.13, 0, 6.29); ctx.fill();
  });
  // Chalk arrows.
  for (const mark of world.chalkMarks) {
    const [x, y] = mark.split(',').map(Number);
    const c = cellCenter(geo, x, y), s = geo.cell;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, s * 0.09); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x - s * 0.22, c.y + s * 0.22); ctx.lineTo(c.x + s * 0.18, c.y - s * 0.18);
    ctx.moveTo(c.x + s * 0.02, c.y - s * 0.22); ctx.lineTo(c.x + s * 0.2, c.y - s * 0.2); ctx.lineTo(c.x + s * 0.18, c.y - s * 0.02);
    ctx.stroke();
  }
  // Thorn traps.
  for (const trap of world.traps) {
    const [x, y] = trap.split(',').map(Number);
    const c = cellCenter(geo, x, y), s = geo.cell;
    ctx.strokeStyle = '#7ee787'; ctx.lineWidth = Math.max(1.8, s * 0.07); ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * s * 0.22 - s * 0.08, c.y + s * 0.3);
      ctx.lineTo(c.x + i * s * 0.22, c.y - s * 0.28);
      ctx.lineTo(c.x + i * s * 0.22 + s * 0.08, c.y + s * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.3, Math.max(1.6, s * 0.05), 0, 6.29); ctx.fill();
  }
  drawExitGate(ctx, world, geo, now);
  for (const door of world.doors.values()) drawLockedGate(ctx, door, geo);
  for (const pickup of world.pickups.values()) drawPickup(ctx, pickup, geo, now);
  // Walls: dark casing under a bright cap so corridors read instantly.
  const wallW = Math.max(3.4, geo.cell * 0.16);
  for (const pass of [{ color: pal.wallDark, w: wallW + 2.6 }, { color: pal.wall, w: wallW }]) {
    ctx.strokeStyle = pass.color; ctx.lineWidth = pass.w; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      const cell = maze.cells[cellIndex(maze, x, y)];
      const x0 = geo.ox + x * geo.cell, y0 = geo.oy + y * geo.cell, x1 = x0 + geo.cell, y1 = y0 + geo.cell;
      if (cell.walls[0]) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
      if (cell.walls[3]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
      if (y === maze.rows - 1 && cell.walls[2]) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
      if (x === maze.cols - 1 && cell.walls[1]) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
    }
    ctx.stroke();
  }
  for (const patrol of world.patrols) drawShadow(ctx, patrol, geo, now);
  drawKeeper(ctx, world, geo, now);
  // Fog-of-war: darkness beyond the lantern, but the maze stays readable
  // and the EXIT glow punches through. A flare pushes the dark back.
  const pc = cellCenter(geo, world.player.px, world.player.py);
  const radius = geo.cell * (world.flareT > 0 ? TUNING.flareRadiusCells + 1.6 : TUNING.lanternRadiusCells + 1.4);
  const fog = ctx.createRadialGradient(pc.x, pc.y, geo.cell * 1.2, pc.x, pc.y, radius * 1.9);
  fog.addColorStop(0, 'rgba(4,6,18,0)');
  fog.addColorStop(0.55, 'rgba(4,6,18,0.16)');
  fog.addColorStop(1, 'rgba(4,6,18,0.52)');
  ctx.fillStyle = fog;
  ctx.fillRect(geo.ox, geo.oy, geo.cell * maze.cols, geo.cell * maze.rows);
  if (world.flareT > 0) {
    const flareGlow = ctx.createRadialGradient(pc.x, pc.y, 4, pc.x, pc.y, geo.cell * TUNING.flareRadiusCells);
    flareGlow.addColorStop(0, 'rgba(255,120,80,0.30)');
    flareGlow.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = flareGlow;
    ctx.fillRect(geo.ox, geo.oy, geo.cell * maze.cols, geo.cell * maze.rows);
    ctx.strokeStyle = 'rgba(255,150,90,0.65)'; ctx.lineWidth = 2; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(pc.x, pc.y, geo.cell * TUNING.flareRadiusCells, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Re-draw the EXIT pill above fog so the goal is never lost.
  drawExitGate(ctx, world, geo, now);
  ctx.restore();
  if (world.hurtT > 0) {
    ctx.fillStyle = 'rgba(255,45,85,' + world.hurtT * 0.28 + ')';
    roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16, 16); ctx.fill();
  }
  return geo;
}
export { roundRect };
