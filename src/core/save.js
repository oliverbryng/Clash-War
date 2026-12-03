// Local persistence of player progress (localStorage).
const KEY = 'clashwar_save_v1';

export const DEFAULT_DECK = ['rifle_squad', 'heavy_gunner', 'rocket_trooper', 'light_tank', 'attack_heli', 'drone_swarm', 'missile_strike', 'sniper'];

const defaults = () => ({
  name: 'Commander',
  trophies: 0,
  bestTrophies: 0,
  gold: 500,
  gems: 50,
  xp: 0,
  level: 1,
  deck: DEFAULT_DECK.slice(),
  unlocked: ['rifle_squad', 'heavy_gunner', 'sniper', 'rocket_trooper', 'combat_medic', 'light_tank', 'attack_heli',
    'drone_swarm', 'missile_strike', 'emp_blast', 'sentry_turret', 'paratroopers'],
  difficulty: 1,
  stats: { matches: 0, wins: 0, losses: 0, draws: 0, threeStars: 0, towersDestroyed: 0, unitsDeployed: 0, damageDealt: 0 },
  settings: { music: 0.55, sfx: 0.8, shake: true, showFps: false, particles: 'high', vibrate: true },
  lastDaily: 0,
});

let data = null;

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    data = raw ? Object.assign(defaults(), JSON.parse(raw)) : defaults();
    data.settings = Object.assign(defaults().settings, data.settings || {});
    data.stats = Object.assign(defaults().stats, data.stats || {});
  } catch (e) {
    data = defaults();
  }
  return data;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage unavailable */ }
}

export function getSave() { return data || loadSave(); }

export function resetSave() { data = defaults(); save(); return data; }

export function xpForLevel(level) { return 100 + (level - 1) * 60; }

export function addXp(amount) {
  const d = getSave();
  d.xp += amount;
  let leveled = false;
  while (d.xp >= xpForLevel(d.level)) { d.xp -= xpForLevel(d.level); d.level++; leveled = true; }
  return leveled;
}
