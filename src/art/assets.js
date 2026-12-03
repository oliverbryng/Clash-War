// Asset orchestrator: generates every procedural sprite sheet up front with progress reporting.
import { buildInfantrySheet, INFANTRY_TYPES } from './infantry.js';
import { buildVehicleSheet, buildHeliSheet, buildJetSheet, buildDroneSheet, buildBomber, buildMissile, buildRocket, buildBomb } from './vehicles.js';
import { buildCannonTower, buildKingTower, buildRadarDish } from './towers.js';
import { buildArena } from './arena.js';
import { silhouette } from './paint.js';

export const ASSETS = {
  infantry: {}, vehicles: {}, heli: [], jet: [], drone: [], towers: {}, arenas: {}, cards: {}, flash: new Map(),
};

const VEHICLE_IDS = ['light_tank', 'battle_tank', 'artillery', 'apc', 'sentry_turret'];

export async function generateAssets(onProgress) {
  const steps = [];
  for (const t of Object.keys(INFANTRY_TYPES)) for (const team of [0, 1]) steps.push(() => { (ASSETS.infantry[t] ||= [])[team] = buildInfantrySheet(t, team); });
  for (const v of VEHICLE_IDS) for (const team of [0, 1]) steps.push(() => { (ASSETS.vehicles[v] ||= [])[team] = buildVehicleSheet(v, team); });
  for (const team of [0, 1]) steps.push(() => { ASSETS.heli[team] = buildHeliSheet(team); ASSETS.jet[team] = buildJetSheet(team); ASSETS.drone[team] = buildDroneSheet(team); });
  steps.push(() => { ASSETS.bomber = buildBomber(); ASSETS.missile = buildMissile(); ASSETS.rocket = buildRocket(); ASSETS.bomb = buildBomb(); ASSETS.radar = buildRadarDish(); });
  steps.push(() => getArena('woodland'));
  steps.push(async () => { const { buildAllCards } = await import('./cards.js'); await buildAllCards(ASSETS); });
  steps.push(async () => { const { buildLogo, buildIcons } = await import('./ui-art.js'); ASSETS.logo = buildLogo(); ASSETS.icons = buildIcons(); });
  for (let i = 0; i < steps.length; i++) {
    await steps[i]();
    onProgress && onProgress((i + 1) / steps.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  return ASSETS;
}

export function getArena(biome) {
  if (!ASSETS.arenas[biome]) {
    ASSETS.arenas[biome] = buildArena(biome);
    ASSETS.towers[biome] = {
      cannon: [buildCannonTower(0, biome), buildCannonTower(1, biome)],
      king: [buildKingTower(0, biome), buildKingTower(1, biome)],
    };
  }
  return ASSETS.arenas[biome];
}

// Lazily build white silhouettes for hit flashes
export function flashOf(img) {
  let f = ASSETS.flash.get(img);
  if (!f) { f = silhouette(img, '#ffffff'); ASSETS.flash.set(img, f); }
  return f;
}
