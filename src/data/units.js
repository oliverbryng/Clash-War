// Configurable statistics for every unit in CLASH WAR.
// Distances are in tiles, times in seconds, speed in tiles/second.
//
// targets: 'ground' (ground units + buildings), 'all' (ground + air), 'buildings' (buildings only)
// weapon: visual/audio identity of the attack (see game/projectiles.js and core/audio.js)

export const UNITS = {
  rifleman: {
    name: 'Rifleman', kind: 'infantry', hp: 330, damage: 68, hitSpeed: 1.0, firstHit: 0.4,
    speed: 1.0, range: 5.0, sight: 5.5, targets: 'all', radius: 0.32, mass: 1,
    weapon: 'rifle', sprite: 'rifleman',
  },
  heavy_gunner: {
    name: 'Heavy Gunner', kind: 'infantry', hp: 880, damage: 30, hitSpeed: 0.22, firstHit: 0.6,
    speed: 0.75, range: 5.0, sight: 5.5, targets: 'all', radius: 0.42, mass: 2.2,
    weapon: 'mg', sprite: 'heavy_gunner',
  },
  sniper: {
    name: 'Sniper', kind: 'infantry', hp: 290, damage: 340, hitSpeed: 2.3, firstHit: 0.9,
    speed: 1.0, range: 7.0, sight: 7.5, targets: 'all', radius: 0.32, mass: 1,
    weapon: 'sniper', sprite: 'sniper',
  },
  rocket_trooper: {
    name: 'Rocket Trooper', kind: 'infantry', hp: 410, damage: 210, hitSpeed: 2.5, firstHit: 0.7,
    speed: 1.0, range: 5.5, sight: 6.0, targets: 'all', radius: 0.34, mass: 1.2, splash: 0.7,
    bonusVsArmored: 2.2, weapon: 'rocket', sprite: 'rocket_trooper',
  },
  combat_medic: {
    name: 'Combat Medic', kind: 'infantry', hp: 520, damage: 38, hitSpeed: 1.2, firstHit: 0.5,
    speed: 1.0, range: 4.0, sight: 5.0, targets: 'all', radius: 0.32, mass: 1,
    heal: 55, healRadius: 3.5, weapon: 'pistol', sprite: 'combat_medic', follower: true,
  },
  flamethrower: {
    name: 'Flame Trooper', kind: 'infantry', hp: 760, damage: 50, hitSpeed: 0.3, firstHit: 0.4,
    speed: 1.0, range: 2.8, sight: 5.0, targets: 'ground', radius: 0.36, mass: 1.4, splash: 1.1, splashCone: true,
    weapon: 'flame', sprite: 'flamethrower',
  },
  paratrooper: {
    name: 'Paratrooper', kind: 'infantry', hp: 290, damage: 58, hitSpeed: 1.0, firstHit: 0.35,
    speed: 1.0, range: 4.0, sight: 5.0, targets: 'all', radius: 0.3, mass: 1,
    weapon: 'smg', sprite: 'paratrooper',
  },
  light_tank: {
    name: 'Light Tank', kind: 'vehicle', hp: 1150, damage: 165, hitSpeed: 1.3, firstHit: 0.5,
    speed: 1.5, range: 4.5, sight: 5.5, targets: 'ground', radius: 0.62, mass: 6, armored: true, splash: 0.5,
    weapon: 'cannon_light', sprite: 'light_tank', turret: true,
  },
  battle_tank: {
    name: 'Main Battle Tank', kind: 'vehicle', hp: 3400, damage: 320, hitSpeed: 2.2, firstHit: 0.8,
    speed: 0.6, range: 4.5, sight: 7.5, targets: 'buildings', radius: 0.85, mass: 18, armored: true, splash: 0.6,
    weapon: 'cannon_heavy', sprite: 'battle_tank', turret: true,
  },
  apc: {
    name: 'Armored Carrier', kind: 'vehicle', hp: 1500, damage: 36, hitSpeed: 0.35, firstHit: 0.5,
    speed: 1.2, range: 4.5, sight: 5.5, targets: 'all', radius: 0.7, mass: 9, armored: true,
    weapon: 'mg', sprite: 'apc', turret: true,
    spawnUnit: 'rifleman', spawnEvery: 9, spawnCount: 1, deathSpawn: 'rifleman', deathSpawnCount: 3,
  },
  artillery: {
    name: 'Artillery', kind: 'vehicle', hp: 950, damage: 230, hitSpeed: 4.2, firstHit: 1.2,
    speed: 0.75, range: 11.0, minRange: 3.0, sight: 11.0, targets: 'ground', radius: 0.7, mass: 8, armored: true, splash: 1.5,
    weapon: 'artillery', sprite: 'artillery', turret: true,
  },
  attack_heli: {
    name: 'Attack Helicopter', kind: 'air', flying: true, hp: 1050, damage: 105, hitSpeed: 0.75, firstHit: 0.5,
    speed: 1.25, range: 4.5, sight: 6.0, targets: 'ground', radius: 0.7, mass: 5, splash: 0.45,
    weapon: 'heli_rockets', sprite: 'attack_heli',
  },
  fighter_jet: {
    name: 'Fighter Jet', kind: 'air', flying: true, hp: 650, damage: 135, hitSpeed: 0.55, firstHit: 0.1,
    speed: 4.2, range: 4.5, sight: 4.5, targets: 'all', radius: 0.6, mass: 4, splash: 0.6,
    weapon: 'jet_missile', sprite: 'fighter_jet', flyover: true,
  },
  drone: {
    name: 'Military Drone', kind: 'air', flying: true, hp: 150, damage: 44, hitSpeed: 1.0, firstHit: 0.3,
    speed: 1.8, range: 2.5, sight: 5.5, targets: 'all', radius: 0.3, mass: 0.6,
    weapon: 'drone_gun', sprite: 'drone',
  },
  sentry_turret: {
    name: 'Sentry Turret', kind: 'building', hp: 1150, damage: 58, hitSpeed: 0.4, firstHit: 0.3,
    speed: 0, range: 5.5, sight: 5.5, targets: 'all', radius: 0.9, mass: 1000, lifetime: 32,
    weapon: 'sentry', sprite: 'sentry_turret', turret: true, building: true,
  },
};

// Default values applied to every unit definition
for (const [id, u] of Object.entries(UNITS)) {
  u.id = id;
  u.flying = !!u.flying;
  u.splash = u.splash || 0;
  u.minRange = u.minRange || 0;
  u.building = !!u.building || u.kind === 'building';
  if (u.kind === 'infantry') u.radius *= 1.12;
}
