// Trophy road arenas. Each arena has its own terrain palette.
export const ARENAS = [
  { name: 'Boot Camp', trophies: 0, biome: 'woodland' },
  { name: 'Forest Outpost', trophies: 200, biome: 'woodland' },
  { name: 'Desert Storm', trophies: 400, biome: 'desert' },
  { name: 'Dune Fortress', trophies: 700, biome: 'desert' },
  { name: 'Frozen Front', trophies: 1000, biome: 'winter' },
  { name: 'Iron Summit', trophies: 1400, biome: 'winter' },
];

export function arenaFor(trophies) {
  let a = ARENAS[0];
  for (const ar of ARENAS) if (trophies >= ar.trophies) a = ar;
  return a;
}

export const DIFFICULTIES = [
  { id: 'recruit', name: 'Recruit', reaction: 1.7, mistake: 0.35, think: 0.9, reward: 0.7, color: '#7fbf5a' },
  { id: 'veteran', name: 'Veteran', reaction: 1.0, mistake: 0.15, think: 0.6, reward: 1.0, color: '#e2c25a' },
  { id: 'elite', name: 'Elite', reaction: 0.55, mistake: 0.06, think: 0.4, reward: 1.25, color: '#ff8a3d' },
  { id: 'legend', name: 'Legend', reaction: 0.3, mistake: 0.0, think: 0.25, reward: 1.5, color: '#ff3d5a' },
];
