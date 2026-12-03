import { UNITS } from './units.js';

// Rarity -> frame colors
export const RARITY = {
  common: { name: 'Standard', frame: ['#b9c2c6', '#5f686c'], glow: '#d0d8dc' },
  rare: { name: 'Elite', frame: ['#f0a54a', '#8a4b12'], glow: '#ffb860' },
  epic: { name: 'Special Ops', frame: ['#c77dff', '#5a1a8f'], glow: '#d9a0ff' },
  legendary: { name: 'Legendary', frame: ['#fff0a8', '#b38a1e'], glow: '#ffe680' },
};

// type: troop | spell | building
// formation: offsets (tiles) for multi-unit cards
export const CARDS = {
  rifle_squad: {
    name: 'Rifle Squad', cost: 3, rarity: 'common', type: 'troop', unit: 'rifleman',
    formation: [[0, -0.55], [-0.6, 0.4], [0.6, 0.4]],
    desc: 'Three versatile riflemen. Hits air and ground. The backbone of every army.', unlock: 0, price: 0,
  },
  heavy_gunner: {
    name: 'Heavy Gunner', cost: 4, rarity: 'common', type: 'troop', unit: 'heavy_gunner',
    desc: 'Shreds infantry and drones with a relentless machine gun. Slow on his feet.', unlock: 0, price: 0,
  },
  sniper: {
    name: 'Sniper', cost: 4, rarity: 'rare', type: 'troop', unit: 'sniper',
    desc: 'Huge damage from very long range. Fragile up close, so keep him protected.', unlock: 0, price: 0,
  },
  rocket_trooper: {
    name: 'Rocket Trooper', cost: 3, rarity: 'rare', type: 'troop', unit: 'rocket_trooper',
    desc: 'Anti-armor rockets deal bonus damage to vehicles and buildings-busting tanks. Slow reload.', unlock: 0, price: 0,
  },
  combat_medic: {
    name: 'Combat Medic', cost: 3, rarity: 'rare', type: 'troop', unit: 'combat_medic',
    desc: 'Follows your troops and keeps them alive by healing everyone nearby.', unlock: 0, price: 0,
  },
  flamethrower: {
    name: 'Flame Trooper', cost: 4, rarity: 'epic', type: 'troop', unit: 'flamethrower',
    desc: 'Short-range cone of fire that melts groups of infantry. Cannot hit air.', unlock: 150, price: 900,
  },
  light_tank: {
    name: 'Light Tank', cost: 4, rarity: 'common', type: 'troop', unit: 'light_tank',
    desc: 'Fast armored vehicle with a medium cannon. Great for quick counter-pushes.', unlock: 0, price: 0,
  },
  battle_tank: {
    name: 'Main Battle Tank', cost: 6, rarity: 'epic', type: 'troop', unit: 'battle_tank',
    desc: 'A slow fortress of steel that only targets buildings. Massive health, massive cannon.', unlock: 100, price: 1200,
  },
  apc: {
    name: 'Armored Carrier', cost: 5, rarity: 'rare', type: 'troop', unit: 'apc',
    desc: 'Drops riflemen while advancing and unloads a full squad when destroyed.', unlock: 300, price: 800,
  },
  artillery: {
    name: 'Artillery', cost: 5, rarity: 'epic', type: 'troop', unit: 'artillery',
    desc: 'Lobs explosive shells at extreme range. Cannot hit targets that get too close.', unlock: 450, price: 1500,
  },
  attack_heli: {
    name: 'Attack Helicopter', cost: 5, rarity: 'rare', type: 'troop', unit: 'attack_heli',
    desc: 'Flying gunship raining rockets on ground targets. Flies straight over the river.', unlock: 0, price: 0,
  },
  fighter_jet: {
    name: 'Fighter Jet', cost: 4, rarity: 'epic', type: 'troop', unit: 'fighter_jet',
    desc: 'Screams down the lane firing missiles at anything in its path, then leaves the battlefield.', unlock: 600, price: 1600,
  },
  drone_swarm: {
    name: 'Drone Swarm', cost: 2, rarity: 'common', type: 'troop', unit: 'drone',
    formation: [[0, -0.5], [-0.55, 0.35], [0.55, 0.35]],
    desc: 'Three cheap flying drones. Weak alone, deadly as a distraction.', unlock: 0, price: 0,
  },
  paratroopers: {
    name: 'Paratroopers', cost: 4, rarity: 'rare', type: 'troop', unit: 'paratrooper', anywhere: true, airdrop: true,
    formation: [[0, -0.6], [-0.7, 0.1], [0.7, 0.1], [-0.35, 0.8], [0.35, 0.8]],
    desc: 'Five soldiers dropped anywhere in the arena. They land after a short descent.', unlock: 0, price: 0,
  },
  reinforcements: {
    name: 'Reinforcements', cost: 6, rarity: 'epic', type: 'troop', unit: 'rifleman',
    group: [['heavy_gunner', 0, -0.6], ['rocket_trooper', -0.8, 0.3], ['rifleman', 0.8, 0.3], ['rifleman', 0, 0.9]],
    desc: 'A mixed fireteam: heavy gunner, rocket trooper and two riflemen rush in together.', unlock: 800, price: 1800,
  },
  missile_strike: {
    name: 'Missile Strike', cost: 4, rarity: 'rare', type: 'spell', anywhere: true,
    spell: { kind: 'missile', radius: 2.5, damage: 560, delay: 1.1 },
    desc: 'A cruise missile from your HQ obliterates everything in the blast radius.', unlock: 0, price: 0,
  },
  airstrike: {
    name: 'Airstrike', cost: 5, rarity: 'epic', type: 'spell', anywhere: true,
    spell: { kind: 'airstrike', radius: 3.2, damage: 135, bombs: 9, bombRadius: 1.4, delay: 1.0, duration: 1.4 },
    desc: 'A bomber carpets the target area with nine high-explosive bombs.', unlock: 1000, price: 2000,
  },
  emp_blast: {
    name: 'EMP Blast', cost: 2, rarity: 'common', type: 'spell', anywhere: true,
    spell: { kind: 'emp', radius: 2.5, damage: 140, stun: 1.2, delay: 0.15 },
    desc: 'Electromagnetic pulse: light damage and stuns all enemies in the area. Resets attacks.', unlock: 0, price: 0,
  },
  sentry_turret: {
    name: 'Sentry Turret', cost: 4, rarity: 'common', type: 'building', unit: 'sentry_turret',
    desc: 'Automated gun turret that hits air and ground. Lures tanks away from your towers.', unlock: 0, price: 0,
  },
};

for (const [id, c] of Object.entries(CARDS)) {
  c.id = id;
  c.formation = c.formation || [[0, 0]];
}

export const ALL_CARD_IDS = Object.keys(CARDS);

// Representative unit stats for card displays
export function cardStats(card) {
  if (card.type === 'spell') {
    const s = card.spell;
    const rows = [['Damage', s.kind === 'airstrike' ? `${s.damage} x${s.bombs}` : s.damage], ['Radius', s.radius]];
    if (s.stun) rows.push(['Stun', s.stun + 's']);
    rows.push(['Tower dmg', '35%']);
    return rows;
  }
  const u = UNITS[card.unit];
  const count = card.group ? card.group.length : card.formation.length;
  const rows = [
    ['Health', u.hp],
    ['Damage', u.damage],
    ['Hit Speed', u.hitSpeed + 's'],
    ['Speed', u.speed === 0 ? '-' : u.speed >= 2 ? 'Very Fast' : u.speed >= 1.4 ? 'Fast' : u.speed >= 0.95 ? 'Medium' : 'Slow'],
    ['Range', u.range],
    ['Targets', u.targets === 'all' ? 'Air & Ground' : u.targets === 'buildings' ? 'Buildings' : 'Ground'],
  ];
  if (count > 1) rows.push(['Count', 'x' + count]);
  if (u.heal) rows.push(['Heal', u.heal + '/s']);
  if (u.lifetime) rows.push(['Lifetime', u.lifetime + 's']);
  if (u.bonusVsArmored) rows.push(['vs Armor', 'x' + u.bonusVsArmored]);
  return rows;
}
