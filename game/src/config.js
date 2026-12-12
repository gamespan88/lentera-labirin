// config.js — every tunable number and palette for Lentera Labirin, in one place.
export const VIEW = { width: 1280, height: 720 };
export const HUD_H = 66;
// Main maze board (left) and side panel (right: minimap + tools + compass).
export const BOARD = { x: 22, y: 84, w: 862, h: 612 };
export const PANEL = { x: 900, y: 84, w: 358, h: 612 };

// One row per level: the maze grows, locked gates and shadow patrols arrive,
// oil gets tighter — harder for a stated reason, never just faster.
export const LEVELS = [
  { cols: 19, rows: 13, doors: 0, patrols: 1, traps: 3, oil: 100, name: 'Ember Court' },
  { cols: 23, rows: 15, doors: 1, patrols: 2, traps: 5, oil: 100, name: 'Locked Garden' },
  { cols: 27, rows: 17, doors: 1, patrols: 3, traps: 7, oil: 95, name: 'Thorn Arcade' },
  { cols: 31, rows: 19, doors: 2, patrols: 4, traps: 9, oil: 95, name: 'Violet Deep' },
  { cols: 35, rows: 21, doors: 2, patrols: 5, traps: 11, oil: 90, name: 'Midnight Vault' },
];
export function levelSpec(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const last = LEVELS[LEVELS.length - 1];
  const extra = level - LEVELS.length;
  return { ...last, cols: last.cols + extra * 2, rows: last.rows + extra, patrols: last.patrols + extra, name: 'Midnight Vault +' + extra };
}

// Palettes rotate per level; the EXIT is always green-gold so it stays findable.
export const PALETTES = [
  { bg: '#10162e', floorA: '#1d2748', floorB: '#182140', wall: '#e8b34b', wallDark: '#9a6b1e', accent: '#ffd166' },
  { bg: '#0d1f1c', floorA: '#17332c', floorB: '#122a24', wall: '#7fd1a8', wallDark: '#2f7a58', accent: '#b7f0c9' },
  { bg: '#241428', floorA: '#37203d', floorB: '#2c1933', wall: '#e58bb1', wallDark: '#8c4668', accent: '#ffc2d9' },
  { bg: '#160f33', floorA: '#251a52', floorB: '#1d1443', wall: '#9d8bff', wallDark: '#5546b8', accent: '#cfc4ff' },
  { bg: '#101820', floorA: '#1b2a38', floorB: '#15222e', wall: '#6fc3df', wallDark: '#2f6d86', accent: '#bdeaff' },
];
export const paletteFor = (level) => PALETTES[(level - 1) % PALETTES.length];

export const TUNING = {
  playerCellsPerSecond: 5.2,   // movement answers at once, still readable
  patrolCellsPerSecond: 1.55,  // shadows stalk, they do not teleport
  oilDrainPerSecond: 0.55,     // wrong turns cost lantern oil
  oilPerStep: 0.045,
  trapOilCost: 9,
  shadowOilCost: 12,
  oilPickup: 26,
  flareSeconds: 6,
  flareRadiusCells: 6.5,
  lanternRadiusCells: 4.6,
  startChalk: 14,
  startFlares: 3,
};
