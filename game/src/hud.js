// hud.js — top bar (TIME / STEPS / OIL / KEYS / LEVEL), side tools panel with
// exit compass, message toast, and the win / lantern-died overlays.
import { VIEW, PANEL, paletteFor } from './config.js';
import { formatTime } from './world.js';
import { roundRect } from './render.js';

function statBox(ctx, x, label, value, color, w = 128) {
  ctx.fillStyle = 'rgba(12,17,36,0.94)';
  roundRect(ctx, x, 10, w, 48, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb2d8'; ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, 23);
  ctx.fillStyle = color; ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText(value, x + w / 2, 44);
}

export function drawHud(ctx, world, now) {
  const pal = paletteFor(world.level);
  ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Title block.
  ctx.fillStyle = 'rgba(12,17,36,0.94)';
  roundRect(ctx, 14, 10, 300, 48, 10); ctx.fill();
  ctx.strokeStyle = pal.wall; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd93b'; ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('🏮 LENTERA LABIRIN', 28, 35);
  statBox(ctx, 326, 'LEVEL', world.level + ' · ' + world.spec.name, '#ffffff', 238);
  statBox(ctx, 576, '⏱ TIME', formatTime(world.time), '#7ee7ff', 118);
  statBox(ctx, 706, '👣 STEPS', String(world.steps), '#ffffff', 118);
  statBox(ctx, 836, '🗝 KEYS', String(world.keysHeld), '#ffd166', 104);
  // Oil bar — the run's real clock.
  ctx.fillStyle = 'rgba(12,17,36,0.94)';
  roundRect(ctx, 952, 10, 314, 48, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#9fb2d8'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('🛢 LANTERN OIL', 966, 23);
  ctx.textAlign = 'right'; ctx.fillStyle = world.oil < 25 ? '#ff5d5d' : '#ffb347';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(Math.ceil(world.oil) + '%', 1252, 23);
  ctx.fillStyle = '#26304f'; roundRect(ctx, 966, 34, 286, 14, 7); ctx.fill();
  const oilW = Math.max(0, Math.min(1, world.oil / 100)) * 286;
  const grad = ctx.createLinearGradient(966, 0, 1252, 0);
  grad.addColorStop(0, '#ff7b39'); grad.addColorStop(1, '#ffd93b');
  ctx.fillStyle = world.oil < 25 && Math.floor(now / 260) % 2 ? '#ff5d5d' : grad;
  if (oilW > 4) { roundRect(ctx, 966, 34, oilW, 14, 7); ctx.fill(); }
}

export function drawSidePanel(ctx, world, now) {
  const pal = paletteFor(world.level);
  const y0 = PANEL.y + 328;
  ctx.fillStyle = 'rgba(10,14,30,0.92)';
  roundRect(ctx, PANEL.x, y0, PANEL.w, PANEL.h - 328, 14); ctx.fill();
  ctx.strokeStyle = pal.wallDark; ctx.lineWidth = 2; ctx.stroke();
  ctx.textBaseline = 'middle';
  // Exit compass: bearing + grid distance, so the goal always pulls.
  const dx = world.exit.x - world.player.cx, dy = world.exit.y - world.player.cy;
  const dist = Math.abs(dx) + Math.abs(dy);
  const cx = PANEL.x + 52, cy = y0 + 48;
  ctx.fillStyle = '#0e5c3a';
  ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#2fe08a'; ctx.lineWidth = 2.4; ctx.stroke();
  const angle = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = '#baffd9';
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-8, -9); ctx.lineTo(-3, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2fe08a'; ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText('EXIT ' + dist + ' cells', PANEL.x + 100, cy - 13);
  ctx.fillStyle = '#c8d4f2'; ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('compass points to the gate', PANEL.x + 100, cy + 14);
  // Tools that change the route, plus the run's remaining hazards — every
  // figure is live state, so the panel earns its space.
  const gatesOpen = [...world.doors.values()].filter((d) => d.open).length;
  const rewardsLeft = [...world.pickups.values()].filter((p) => p.type !== 'key').length;
  const rows = [
    ['✏️  C — Chalk mark', world.chalkLeft + ' left', '#ffffff'],
    ['🧨  F — Flare light', world.flares + ' left' + (world.flareT > 0 ? ' · LIT ' + world.flareT.toFixed(0) + 's' : ''), '#ff9f8a'],
    ['🗝  Golden key', world.keysHeld > 0 ? 'carried — gate will open' : 'find one for locked gates', '#ffd166'],
    ['🚪  Locked gates', world.doors.size ? gatesOpen + '/' + world.doors.size + ' opened' : 'none this level', '#ff9f43'],
    ['👁  Shadows', world.patrols.length + ' patrolling — touch = -12 oil', '#c4a6ff'],
    ['🌵  Thorns', world.traps.size + ' traps · ' + rewardsLeft + ' pickups left', '#7ee787'],
  ];
  rows.forEach(([label, value, color], i) => {
    const y = y0 + 94 + i * 29;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    roundRect(ctx, PANEL.x + 14, y - 13, PANEL.w - 28, 27, 8); ctx.fill();
    ctx.fillStyle = color; ctx.font = '800 16.5px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, PANEL.x + 24, y);
    ctx.fillStyle = '#c8d4f2'; ctx.font = '600 14.5px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(value, PANEL.x + PANEL.w - 24, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#8fa3cc'; ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText('WASD/arrows · click to walk · R restart', PANEL.x + PANEL.w / 2, y0 + PANEL.h - 328 - 18);
  // Message toast over the board's bottom edge.
  if (world.messageT > 0 && world.status === 'play') {
    ctx.font = '800 19px system-ui, sans-serif';
    const w = ctx.measureText(world.message).width + 36;
    ctx.fillStyle = 'rgba(6,10,24,0.88)';
    roundRect(ctx, 453 - w / 2, 652, w, 38, 12); ctx.fill();
    ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(world.message, 453, 672);
  }
  void now;
}

export function drawOverlay(ctx, world) {
  if (world.status === 'play') return;
  ctx.fillStyle = world.status === 'won' ? 'rgba(4,26,16,0.62)' : 'rgba(2,3,10,0.78)';
  ctx.fillRect(0, 66, 884, VIEW.height - 66);
  const cx = 453, cy = 360;
  ctx.fillStyle = 'rgba(10,16,34,0.96)';
  roundRect(ctx, cx - 300, cy - 168, 600, 336, 20); ctx.fill();
  ctx.strokeStyle = world.status === 'won' ? '#2fe08a' : '#ff5d5d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (world.status === 'won') {
    ctx.font = '900 52px system-ui, sans-serif'; ctx.fillStyle = '#baffd9';
    ctx.fillText('🏮 EXIT REACHED!', cx, cy - 112);
    ctx.font = '800 21px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('Level ' + world.level + ' · ' + world.spec.name + ' cleared', cx, cy - 62);
    const stats = [
      ['⏱ Time', formatTime(world.time)], ['👣 Steps', String(world.steps)],
      ['🛢 Oil left', Math.ceil(world.oil) + '%'], ['🗺 Map filled', Math.round(world.visited.size / (world.maze.cols * world.maze.rows) * 100) + '%'],
    ];
    stats.forEach(([label, value], i) => {
      const x = cx - 220 + (i % 2) * 240, y = cy - 6 + Math.floor(i / 2) * 62;
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; roundRect(ctx, x - 105, y - 26, 210, 52, 10); ctx.fill();
      ctx.fillStyle = '#9fb2d8'; ctx.font = '800 14px system-ui, sans-serif'; ctx.fillText(label, x, y - 11);
      ctx.fillStyle = '#ffd93b'; ctx.font = '900 24px system-ui, sans-serif'; ctx.fillText(value, x, y + 13);
    });
    ctx.fillStyle = '#2fe08a'; ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText('ENTER — next maze (bigger, more shadows)', cx, cy + 128);
  } else {
    ctx.font = '900 50px system-ui, sans-serif'; ctx.fillStyle = '#ffb3b3';
    ctx.fillText('🕯 THE LANTERN DIED', cx, cy - 92);
    ctx.font = '700 21px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText('Out of oil after ' + world.steps + ' steps in ' + formatTime(world.time) + '.', cx, cy - 34);
    ctx.fillText('Chalk your turns, flare the junctions, grab oil in dead ends.', cx, cy + 4);
    ctx.fillStyle = '#ffd93b'; ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText('R — relight and try again', cx, cy + 76);
  }
}
