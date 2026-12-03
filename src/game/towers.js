// Tower definitions and creation.
import { TOWER_LAYOUT, ARENA_H } from '../core/config.js';

export const TOWER_STATS = {
  cannon: { name: 'Cannon Tower', hp: 2600, damage: 92, hitSpeed: 0.8, range: 7.5, radius: 1.45, weapon: 'tower_cannon' },
  king: { name: 'President HQ', hp: 4300, damage: 118, hitSpeed: 1.0, range: 7.0, radius: 1.9, weapon: 'king_gun' },
};

export function createTowers(battle, team) {
  const out = [];
  for (const t of TOWER_LAYOUT) {
    const s = TOWER_STATS[t.kind];
    out.push({
      id: battle.nextId++, type: 'tower', kind: t.kind, team, lane: t.lane,
      x: t.x, y: team === 0 ? t.y : ARENA_H - t.y,
      hp: s.hp, maxHp: s.hp, radius: s.radius, def: s,
      flying: false, building: true, alive: true, active: t.kind !== 'king',
      target: null, cd: 0, turretAngle: team === 0 ? -Math.PI / 2 : Math.PI / 2,
      hitFlash: 0, lastFire: -10, stun: 0, recoil: 0, lastHit: -10,
    });
  }
  return out;
}
