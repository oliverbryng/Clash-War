// Global configuration and constants for CLASH WAR.

export const VIEW_W = 720;          // logical canvas width
export const VIEW_H = 1280;         // logical canvas height

// Arena (world space is measured in tiles)
export const ARENA_W = 18;
export const ARENA_H = 32;
export const TILE_W = 40;           // pixels per tile horizontally
export const TILE_H = 30;           // pixels per tile vertically (foreshortened -> angled top-down look)
export const ARENA_X = 0;
export const ARENA_Y = 104;
export const DEPTH = TILE_H / TILE_W; // vertical squash factor

export const RIVER_TOP = 15;
export const RIVER_BOTTOM = 17;
export const RIVER_MID = 16;
export const BRIDGES = [3.5, 14.5];
export const BRIDGE_HALF = 1.15;    // half width of a bridge (tiles)

export const TEAM_PLAYER = 0;
export const TEAM_ENEMY = 1;

// Match rules
export const SIM_DT = 1 / 60;
export const MATCH_TIME = 180;      // regulation seconds
export const DOUBLE_ELIXIR_AT = 60; // seconds remaining when double elixir starts
export const OVERTIME = 120;        // sudden death seconds
export const ELIXIR_MAX = 10;
export const ELIXIR_START = 5;
export const ELIXIR_RATE = 1 / 2.8; // elixir per second (normal)
export const DEPLOY_TIME = 1.0;     // seconds before deployed troops activate
export const TOWER_SPELL_FACTOR = 0.35;

// Tower layout. y given for the player (bottom) side; the enemy is mirrored.
export const TOWER_LAYOUT = [
  { kind: 'cannon', x: 3.5, y: 25.5, lane: 0 },
  { kind: 'cannon', x: 14.5, y: 25.5, lane: 1 },
  { kind: 'king', x: 9, y: 29, lane: -1 },
];

export const PALETTE = {
  green: '#4b5a2a', olive: '#6b7436', darkOlive: '#3a4222', charcoal: '#1d201b', black: '#101210',
  steel: '#7d868a', steelDark: '#4a5155', sand: '#d8c592', sandDark: '#a8915a',
  gold: '#d9b25a', goldLight: '#f4dc8e', goldDark: '#8d6a24',
  blue: '#3d8bff', blueDark: '#1f4fa8', red: '#ff4a3d', redDark: '#a8231c',
  elixir: '#d63cff', elixirDark: '#7a1aa3', white: '#f3f1e7',
};

export const TEAM_COLORS = [
  { main: '#3f8cff', dark: '#1d4c9e', light: '#9cc7ff', name: 'blue' },
  { main: '#ff4b3e', dark: '#9e2219', light: '#ffb0a8', name: 'red' },
];

export const FONT_TITLE = 'BlackOps, Impact, "Arial Black", sans-serif';
export const FONT_UI = 'Russo, "Trebuchet MS", "Arial Black", sans-serif';

export const worldToScreenX = (x) => ARENA_X + x * TILE_W;
export const worldToScreenY = (y) => ARENA_Y + y * TILE_H;
export const screenToWorldX = (px) => (px - ARENA_X) / TILE_W;
export const screenToWorldY = (py) => (py - ARENA_Y) / TILE_H;
