// Ground navigation: river crossing via bridges, obstacle sliding and steering.
import { ARENA_W, ARENA_H, RIVER_TOP, RIVER_BOTTOM, BRIDGES, BRIDGE_HALF } from '../core/config.js';

const BANK_PAD = 0.35;

export function regionOf(y) {
  if (y <= RIVER_TOP) return -1;      // top (enemy) half
  if (y >= RIVER_BOTTOM) return 1;    // bottom (player) half
  return 0;                            // inside river band (on a bridge)
}

export function onBridgeX(x, r = 0) {
  for (const b of BRIDGES) if (Math.abs(x - b) <= BRIDGE_HALF - r) return b;
  return null;
}

export function isWalkable(x, y, r = 0) {
  if (x < r || x > ARENA_W - r || y < r || y > ARENA_H - r) return false;
  if (y > RIVER_TOP - r * 0.2 && y < RIVER_BOTTOM + r * 0.2) return onBridgeX(x, r * 0.6) !== null;
  return true;
}

// Returns the next point a ground unit should walk toward in order to reach (tx, ty).
export function nextWaypoint(ux, uy, tx, ty, r) {
  const ur = regionOf(uy);
  let tr = regionOf(ty);
  if (tr === 0) tr = ur === 0 ? (ty < (RIVER_TOP + RIVER_BOTTOM) / 2 ? -1 : 1) : -ur; // target hovering over river

  if (ur === 0) {
    // On the bridge: keep going toward the target's bank, staying on the deck.
    const b = onBridgeX(ux, 0) ?? nearestBridge(ux, tx);
    const exitY = tr < 0 ? RIVER_TOP - BANK_PAD - 0.4 : RIVER_BOTTOM + BANK_PAD + 0.4;
    if (tr === ur) return { x: tx, y: ty };
    return { x: clampToBridge(ux, b, r), y: exitY };
  }
  if (ur === tr) return { x: tx, y: ty };

  // Need to cross: pick the bridge with the shortest overall route.
  const b = nearestBridge(ux, tx, uy, ty);
  const nearBankY = ur > 0 ? RIVER_BOTTOM + BANK_PAD : RIVER_TOP - BANK_PAD;
  const farBankY = ur > 0 ? RIVER_TOP - BANK_PAD - 0.4 : RIVER_BOTTOM + BANK_PAD + 0.4;
  const aligned = Math.abs(ux - b) < BRIDGE_HALF - r - 0.05;
  if (aligned && Math.abs(uy - nearBankY) < 1.2) return { x: clampToBridge(ux, b, r), y: farBankY };
  // Approach the bridge entrance; aim slightly diagonally so units merge smoothly.
  return { x: b + Math.max(-0.4, Math.min(0.4, (ux - b) * 0.3)), y: nearBankY + (ur > 0 ? 0.1 : -0.1) };
}

function clampToBridge(x, b, r) {
  const lim = BRIDGE_HALF - r - 0.05;
  return Math.max(b - lim, Math.min(b + lim, x));
}

export function nearestBridge(ux, tx, uy = 0, ty = 0) {
  let best = BRIDGES[0], bestCost = Infinity;
  for (const b of BRIDGES) {
    const c = Math.abs(ux - b) + Math.abs(tx - b);
    if (c < bestCost) { bestCost = c; best = b; }
  }
  return best;
}

// Move with sliding against the river banks and arena borders.
export function slideMove(u, nx, ny) {
  const r = u.radius;
  if (u.flying) {
    u.x = Math.max(0.3, Math.min(ARENA_W - 0.3, nx));
    u.y = Math.max(-3, Math.min(ARENA_H + 3, ny));
    return;
  }
  if (isWalkable(nx, ny, r)) { u.x = nx; u.y = ny; return; }
  if (isWalkable(nx, u.y, r)) { u.x = nx; return; }
  if (isWalkable(u.x, ny, r)) { u.y = ny; return; }
  // Stuck inside an illegal spot (e.g. pushed by others): resolve to nearest valid point.
  if (!isWalkable(u.x, u.y, r)) resolveIllegal(u);
}

export function resolveIllegal(u) {
  const r = u.radius;
  u.x = Math.max(r, Math.min(ARENA_W - r, u.x));
  u.y = Math.max(r, Math.min(ARENA_H - r, u.y));
  if (isWalkable(u.x, u.y, r)) return;
  // inside the river away from bridges
  const b = BRIDGES.reduce((a, c) => (Math.abs(c - u.x) < Math.abs(a - u.x) ? c : a));
  const toBridge = Math.abs(u.x - b) - (BRIDGE_HALF - r * 0.6);
  const toBank = Math.min(u.y - (RIVER_TOP - r * 0.2), (RIVER_BOTTOM + r * 0.2) - u.y);
  if (toBridge < toBank) u.x = u.x < b ? b - (BRIDGE_HALF - r * 0.6) + 0.01 : b + (BRIDGE_HALF - r * 0.6) - 0.01;
  else u.y = (u.y < (RIVER_TOP + RIVER_BOTTOM) / 2) ? RIVER_TOP - r * 0.2 - 0.01 : RIVER_BOTTOM + r * 0.2 + 0.01;
}
