// Level table and palettes for Miso and the Lantern Maze.
// Difficulty grows for a reason, never just by size: the growing-tree
// mix slides from river-like corridors toward branchy thickets, braid
// loops multiply so wrong turns can be escaped, then keys, darkness,
// gargoyles, bombs and portals arrive one at a time.

export const VIEW = { w: 1280, h: 720, hudH: 62, mazeX: 18, mazeY: 76, mazeW: 876, mazeH: 626, panelX: 910, panelW: 352 };

export const LEVELS = [
  { name: 'First Lantern',      cols: 11, rows: 9,  mix: 0.90, braid: 0.00, keys: 0, wardens: 0, traps: 0, gems: 3,  dark: 99, bombs: 0, portals: 0, theme: 0 },
  { name: 'Chalk and Thread',   cols: 13, rows: 9,  mix: 0.85, braid: 0.10, keys: 0, wardens: 0, traps: 2, gems: 4,  dark: 99, bombs: 0, portals: 0, theme: 0 },
  { name: 'The Gargoyle Wakes', cols: 13, rows: 11, mix: 0.80, braid: 0.15, keys: 0, wardens: 1, traps: 2, gems: 4,  dark: 99, bombs: 0, portals: 0, theme: 1 },
  { name: 'A Key in the Dark',  cols: 15, rows: 11, mix: 0.75, braid: 0.20, keys: 1, wardens: 1, traps: 3, gems: 5,  dark: 99, bombs: 1, portals: 0, theme: 1 },
  { name: 'Oil and Embers',     cols: 15, rows: 13, mix: 0.75, braid: 0.25, keys: 1, wardens: 2, traps: 3, gems: 5,  dark: 7,  bombs: 1, portals: 0, theme: 2 },
  { name: 'The Sunken Vault',   cols: 17, rows: 13, mix: 0.70, braid: 0.30, keys: 1, wardens: 2, traps: 4, gems: 6,  dark: 6,  bombs: 2, portals: 0, theme: 2 },
  { name: 'Two Locks Deep',     cols: 19, rows: 13, mix: 0.65, braid: 0.30, keys: 2, wardens: 2, traps: 4, gems: 6,  dark: 6,  bombs: 2, portals: 0, theme: 3 },
  { name: 'Cracked Walls',      cols: 19, rows: 15, mix: 0.60, braid: 0.35, keys: 2, wardens: 3, traps: 5, gems: 7,  dark: 5,  bombs: 3, portals: 0, theme: 3 },
  { name: 'The Twin Portals',   cols: 23, rows: 17, mix: 0.58, braid: 0.38, keys: 2, wardens: 3, traps: 5, gems: 7,  dark: 5,  bombs: 2, portals: 1, theme: 4 },
  { name: 'Gargoyle Court',     cols: 23, rows: 17, mix: 0.55, braid: 0.40, keys: 2, wardens: 4, traps: 6, gems: 8,  dark: 4.6, bombs: 3, portals: 1, theme: 4 },
  { name: 'The Long River',     cols: 25, rows: 17, mix: 0.55, braid: 0.43, keys: 3, wardens: 4, traps: 6, gems: 8,  dark: 4.6, bombs: 3, portals: 1, theme: 5 },
  { name: 'Crown of the Maze',  cols: 27, rows: 19, mix: 0.52, braid: 0.45, keys: 3, wardens: 5, traps: 7, gems: 10, dark: 4.3, bombs: 4, portals: 1, theme: 5 },
];

export const THEMES = [
  { name: 'Dawn Hedge',   floorLit: '#f2dfae', floorMem: '#cdb98d', floorDark: '#232a4a', wallLit: '#3f7a4e', wallMem: '#2e5c3b', wallDark: '#141b38', accent: '#ffb84d' },
  { name: 'Stone Chapel', floorLit: '#e8dcc0', floorMem: '#bfb096', floorDark: '#20264a', wallLit: '#5b6b8c', wallMem: '#43516e', wallDark: '#131a36', accent: '#ffd166' },
  { name: 'Ember Vault',  floorLit: '#f0d3a0', floorMem: '#c4a678', floorDark: '#261f42', wallLit: '#8c4a3a', wallMem: '#6b382c', wallDark: '#171233', accent: '#ff9e57' },
  { name: 'Sunken Library', floorLit: '#e6dcb4', floorMem: '#b8ad88', floorDark: '#1d2748', wallLit: '#3a6b6e', wallMem: '#2c5154', wallDark: '#111831', accent: '#ffe08a' },
  { name: 'Violet Deep',  floorLit: '#e2d4f2', floorMem: '#afa0c4', floorDark: '#211a44', wallLit: '#5e4390', wallMem: '#47336e', wallDark: '#140f33', accent: '#ffc46b' },
  { name: 'Crown Dark',   floorLit: '#f4e3b2', floorMem: '#c9b384', floorDark: '#1a1c40', wallLit: '#7a5a2e', wallMem: '#5c4423', wallDark: '#100f2e', accent: '#ffd700' },
];

// The exit is the only cold light in the game: everything else is warm
// lantern gold, so the way out wins the first glance at any size.
export const EXIT_CYAN = '#7df9ff';
export const GOLD = '#ffd166';
export const INK = '#f7ecd2';
