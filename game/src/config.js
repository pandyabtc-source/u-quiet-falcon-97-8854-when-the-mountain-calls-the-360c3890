// When the Mountain Calls — tuning numbers and colours, all in one place.
// The screen is a fixed 1248 x 760 logical canvas; the renderer scales it to
// the window, so no rule below depends on the browser's size.

export const CELL_W = 13;
export const CELL_H = 19;
export const COLS = 96;
export const ROWS = 40;

// The map occupies the left of the screen; the panel takes the right.
export const MAP_W = 65;
export const MAP_H = 37;
export const PANEL_X = 67;

export const PLAYER = {
  hp: 30,
  attack: 5,
  warmth: 20,
  maxWarmth: 20,
};

// How many turns pass before the cold bites in snow and storm ground.
export const COLD_EVERY = 6;

// A campfire heals this much warmth and health when the player rests on it.
export const FIRE_WARMTH = 8;
export const FIRE_HEAL = 6;

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#12161d',
  panelEdge: '#2b3442',
  text: '#e6e1d3',
  muted: '#8b93a3',
  dim: '#5a6270',
  accent: '#f2c94c',
  danger: '#e5534b',
  good: '#7ee787',
  cold: '#79c0ff',
  player: '#ffd166',
  goat: '#d8b4fe',
  wolf: '#f0883e',
  wraith: '#a5d6ff',
  beast: '#ff7b72',
  wall: '#6e7681',
  floor: '#c9d1d9',
  trail: '#8b949e',
  pine: '#3fb950',
  snow: '#e6edf3',
  water: '#58a6ff',
  ice: '#79c0ff',
  cliff: '#bc8cff',
  dark: '#484f58',
  fire: '#ff9e64',
  gear: '#f2c94c',
  relic: '#ffd700',
};

export const FONT = '"DejaVu Sans Mono", "Noto Sans Mono", Menlo, Consolas, monospace';

/** Where the best (fewest-turn) win is kept between visits, this browser only. */
export const BEST_KEY = 'when-the-mountain-calls.best-turns';
