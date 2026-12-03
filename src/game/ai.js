// AI opponent. It plays through the exact same command interface as the human player.
import { ARENA_W, ARENA_H, RIVER_TOP, RIVER_BOTTOM, BRIDGES } from '../core/config.js';
import { CARDS } from '../data/cards.js';
import { UNITS } from '../data/units.js';
import { dist } from '../core/math.js';

// Pre-built AI decks; one is chosen per match.
export const AI_DECKS = [
  ['battle_tank', 'sniper', 'combat_medic', 'rifle_squad', 'drone_swarm', 'missile_strike', 'rocket_trooper', 'emp_blast'],
  ['light_tank', 'attack_heli', 'heavy_gunner', 'drone_swarm', 'rocket_trooper', 'missile_strike', 'sentry_turret', 'rifle_squad'],
  ['apc', 'artillery', 'heavy_gunner', 'sniper', 'emp_blast', 'airstrike', 'drone_swarm', 'rocket_trooper'],
  ['battle_tank', 'flamethrower', 'paratroopers', 'fighter_jet', 'rocket_trooper', 'missile_strike', 'sentry_turret', 'drone_swarm'],
  ['reinforcements', 'light_tank', 'attack_heli', 'combat_medic', 'emp_blast', 'airstrike', 'heavy_gunner', 'sniper'],
];

const unitValue = (u) => {
  if (u.type === 'tower') return 0;
  const card = u.def.cardCost || 3;
  return card * (u.hp / u.maxHp);
};

export class AIPlayer {
  constructor(battle, team, difficulty, rngSeed = 7) {
    this.b = battle;
    this.team = team;
    this.diff = difficulty;
    this.thinkT = 1.5;
    this.pending = null;     // a decided play waiting for its reaction delay
    this.attackLane = null;
    this.r = battle.rng;
    this.lastPlay = -10;
  }

  // world y for a "forward distance" from our own back line
  wy(rel) { return this.team === 0 ? rel : ARENA_H - rel; }
  rel(y) { return this.team === 0 ? y : ARENA_H - y; }
  get me() { return this.b.players[this.team]; }

  update(dt) {
    const b = this.b;
    if (b.phase !== 'regulation' && b.phase !== 'overtime') return;
    if (this.pending) {
      this.pending.delay -= dt;
      if (this.pending.delay <= 0) {
        const p = this.pending;
        this.pending = null;
        const res = b.issue({ team: this.team, cardId: p.cardId, x: p.x, y: p.y });
        if (res.ok) this.lastPlay = b.time;
      }
      return;
    }
    this.thinkT -= dt;
    if (this.thinkT > 0) return;
    this.thinkT = this.diff.think * (0.7 + this.r.next() * 0.6);
    const play = this.decide();
    if (play) {
      const isDefense = play.defense;
      play.delay = isDefense ? this.diff.reaction * (0.6 + this.r.next() * 0.6) : 0.1 + this.r.next() * 0.3;
      this.pending = play;
    }
  }

  // ----- perception -----
  threats() {
    const b = this.b;
    const enemy = 1 - this.team;
    const lanes = [{ value: 0, units: [], air: 0, ground: 0, armored: 0, swarm: 0, buildingsOnly: 0, nearestRel: 99 },
      { value: 0, units: [], air: 0, ground: 0, armored: 0, swarm: 0, buildingsOnly: 0, nearestRel: 99 }];
    for (const u of b.units) {
      if (u.team !== enemy || !u.alive || u.building) continue;
      const rel = this.rel(u.y);
      if (rel > RIVER_BOTTOM + 3.5) continue; // still deep in their half -> not yet a threat
      const lane = u.x < ARENA_W / 2 ? 0 : 1;
      const L = lanes[lane];
      const cost = CARDS[Object.keys(CARDS).find((k) => CARDS[k].unit === u.def.id)]?.cost || 3;
      const v = cost * (u.hp / u.maxHp) / (u.def.id === 'rifleman' || u.def.id === 'drone' || u.def.id === 'paratrooper' ? 3 : 1);
      L.value += v;
      L.units.push(u);
      if (u.flying) L.air += v; else L.ground += v;
      if (u.def.armored) L.armored += v;
      if (u.maxHp < 400) L.swarm++;
      if (u.def.targets === 'buildings') L.buildingsOnly += v;
      L.nearestRel = Math.min(L.nearestRel, rel);
    }
    return lanes;
  }

  myForce() {
    const lanes = [0, 0];
    for (const u of this.b.units) {
      if (u.team !== this.team || !u.alive || u.building) continue;
      lanes[u.x < ARENA_W / 2 ? 0 : 1] += (u.hp / u.maxHp) * 2.5;
    }
    return lanes;
  }

  hand() {
    return this.me.hand.map((id) => CARDS[id]).filter((c) => c.cost <= this.me.elixir);
  }

  // ----- decision making -----
  decide() {
    const b = this.b;
    const elixir = this.me.elixir;
    const threats = this.threats();
    const mine = this.myForce();
    const mistake = this.r.next() < this.diff.mistake;

    // 1) Spell value check: a juicy cluster or a tower we can finish.
    const spellPlay = this.considerSpells();
    if (spellPlay && !mistake) return spellPlay;

    // 2) Defense
    const lane = threats[0].value - mine[0] * 0.6 > threats[1].value - mine[1] * 0.6 ? 0 : 1;
    const T = threats[lane];
    const netThreat = T.value - mine[lane] * 0.6;
    if (T.units.length && netThreat > 0.8 && T.nearestRel < RIVER_BOTTOM + 3) {
      const d = this.chooseDefense(T, lane);
      if (d) return d;
      if (elixir < 9) return null; // save up to defend properly
    }

    // 3) Attack / build a push
    const threshold = this.diff.id === 'recruit' ? 9.5 : this.diff.id === 'veteran' ? 8 : 7;
    const supporting = this.supportExistingPush();
    if (supporting && elixir >= 4) return supporting;
    if (elixir >= threshold || (elixir >= 9.5)) return this.startPush(mistake);
    return null;
  }

  considerSpells() {
    const b = this.b;
    const enemy = 1 - this.team;
    const spells = this.hand().filter((c) => c.type === 'spell');
    if (!spells.length) return null;
    let best = null;
    for (const c of spells) {
      const s = c.spell;
      // candidate centers: each enemy unit's position (predicted a bit ahead)
      for (const u of b.units) {
        if (u.team !== enemy || !u.alive || u.untargetable) continue;
        const lead = s.delay * (u.moving ? u.def.speed : 0);
        const cx = u.x + Math.cos(u.facing) * lead, cy = u.y + Math.sin(u.facing) * lead;
        let value = 0, count = 0;
        for (const o of b.units) {
          if (o.team !== enemy || !o.alive || o.untargetable) continue;
          if (dist(cx, cy, o.x, o.y) <= s.radius * 0.9) {
            const hpFrac = Math.min(1, (s.damage * (s.bombs ? 3 : 1)) / o.hp);
            value += (o.def.cardValue || this.cardValueOf(o)) * hpFrac; count++;
          }
        }
        // bonus if a damaged tower is caught
        for (const t of b.towers) {
          if (t.team !== enemy || !t.alive) continue;
          if (dist(cx, cy, t.x, t.y) <= s.radius + t.radius * 0.5) {
            value += t.hp <= s.damage * 0.35 * (s.bombs ? 3 : 1) ? 20 : 0.6;
          }
        }
        const need = c.cost * (s.kind === 'emp' ? 0.9 : 1.15);
        if (value >= need && (!best || value - c.cost > best.score)) best = { cardId: c.id, x: cx, y: cy, score: value - c.cost, defense: true };
      }
      // Finish off towers directly
      for (const t of b.towers) {
        if (t.team !== enemy || !t.alive) continue;
        const towerDmg = s.damage * 0.35 * (s.bombs ? s.bombs * 0.5 : 1);
        if (t.hp <= towerDmg) best = { cardId: c.id, x: t.x, y: t.y + (this.team === 0 ? 0.5 : -0.5), score: 99, defense: false };
      }
    }
    return best;
  }

  cardValueOf(u) {
    const id = Object.keys(CARDS).find((k) => CARDS[k].unit === u.def.id);
    const c = CARDS[id];
    if (!c) return 1;
    return c.cost / (c.formation.length || 1);
  }

  chooseDefense(T, lane) {
    const hand = this.hand().filter((c) => c.type !== 'spell');
    if (!hand.length) return null;
    const front = T.units.reduce((a, u) => (this.rel(u.y) < this.rel(a.y) ? u : a), T.units[0]);
    let best = null, bestScore = -Infinity;
    for (const c of hand) {
      const u = UNITS[c.unit];
      let score = 0;
      const hitsAir = u.targets === 'all';
      if (T.air > 0 && !hitsAir) score -= 6 * (T.air / Math.max(1, T.value));
      if (T.air > 0 && hitsAir) score += 3;
      if (T.armored > 0 && (u.bonusVsArmored || u.id === 'battle_tank' || u.id === 'heavy_gunner')) score += 3;
      if (T.swarm >= 3 && (u.splash > 0.6 || u.weapon === 'mg' || c.id === 'flamethrower')) score += 3;
      if (T.buildingsOnly > 0 && c.type === 'building') score += 4;
      if (T.buildingsOnly > 0 && (u.damage / u.hitSpeed) > 150) score += 2;
      if (u.targets === 'buildings') score -= 8;          // tanks are poor defenders
      if (c.unit === 'fighter_jet') score += T.air > 0 ? 2 : -2;
      score -= Math.max(0, c.cost - T.value) * 0.6;           // don't overspend
      score += this.r.next() * 1.5;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (!best) return null;
    // Placement
    let x, ry;
    const u = UNITS[best.unit];
    if (best.type === 'building') {
      x = lane === 0 ? 5.6 : ARENA_W - 5.6; ry = 22.5;     // pull spot just inside the threatened lane
    } else if (best.airdrop) {
      x = front.x; ry = this.rel(front.y) + 1.2;
    } else if (u.range >= 5) {
      // ranged: behind the tower, opposite side of the threat
      x = lane === 0 ? 4.5 : 13.5; ry = 28.5;
    } else {
      // melee-ish: in front of the threat, near our side of the river
      x = Math.max(1, Math.min(ARENA_W - 1, front.x + (front.x < 9 ? 1 : -1)));
      ry = Math.max(RIVER_BOTTOM + 1, Math.min(this.rel(front.y) + 2.5, 28));
    }
    const y = this.wy(ry);
    if (!this.b.canDeploy(this.team, best.id, x, y)) return null;
    return { cardId: best.id, x, y, defense: true };
  }

  supportExistingPush() {
    // If we have a tank already crossing, add support behind it.
    const b = this.b;
    const tank = b.units.find((u) => u.team === this.team && u.alive && (u.def.kind === 'vehicle' || u.def.id === 'attack_heli'));
    if (!tank) return null;
    const rel = this.rel(tank.y);
    if (rel < 12 || rel > 22) return null;
    const support = this.hand().filter((c) => c.type === 'troop' && UNITS[c.unit].targets !== 'buildings' && UNITS[c.unit].kind === 'infantry');
    if (!support.length) return null;
    const c = support[Math.floor(this.r.next() * support.length)];
    const x = Math.max(1, Math.min(ARENA_W - 1, tank.x));
    let ry = Math.min(rel, 18.5) - 0.3;
    ry = Math.max(ry, RIVER_BOTTOM + 0.8);
    const y = this.wy(ry);
    if (!b.canDeploy(this.team, c.id, x, y)) return null;
    return { cardId: c.id, x, y, defense: false };
  }

  startPush(mistake) {
    const b = this.b;
    const hand = this.hand().filter((c) => c.type !== 'spell' && c.type !== 'building');
    if (!hand.length) {
      // dump a building or spell on cooldown? just cycle cheapest card safely
      const cheap = this.me.hand.map((id) => CARDS[id]).filter((c) => c.cost <= this.me.elixir && c.type === 'building')[0];
      if (cheap) return { cardId: cheap.id, x: ARENA_W / 2, y: this.wy(23), defense: false };
      return null;
    }
    // choose lane: weaker enemy tower
    const enemy = 1 - this.team;
    const lt = [b.laneTower(enemy, 0), b.laneTower(enemy, 1)];
    let lane;
    if (!lt[0].alive && lt[1].alive) lane = 0;
    else if (!lt[1].alive && lt[0].alive) lane = 1;
    else lane = lt[0].hp < lt[1].hp - 200 ? 0 : lt[1].hp < lt[0].hp - 200 ? 1 : (this.attackLane ?? (this.r.next() < 0.5 ? 0 : 1));
    if (mistake) lane = this.r.next() < 0.5 ? 0 : 1;
    this.attackLane = lane;
    const bridgeX = BRIDGES[lane];
    // Prefer tanky units to lead, placed at the back so elixir builds up behind them.
    const sorted = hand.slice().sort((a, b2) => UNITS[b2.unit].hp * (b2.formation.length) - UNITS[a.unit].hp * (a.formation.length));
    const c = this.diff.id === 'recruit' ? hand[Math.floor(this.r.next() * hand.length)] : sorted[0];
    const u = UNITS[c.unit];
    let x, ry;
    if (c.airdrop) {
      // drop on a damaged tower
      const t = lt[lane].alive ? lt[lane] : b.kingOf(enemy);
      x = t.x + (lane === 0 ? 1.2 : -1.2); ry = this.rel(t.y) + 2.2;
    } else if (u.targets === 'buildings' || u.hp > 1500) {
      x = lane === 0 ? 6 : 12; ry = 30.5;           // behind the king tower to build elixir
    } else if (u.flyover) {
      x = bridgeX; ry = 20;
    } else {
      x = bridgeX + (lane === 0 ? 0.3 : -0.3); ry = RIVER_BOTTOM + 1.0;
    }
    const y = this.wy(ry);
    if (!b.canDeploy(this.team, c.id, x, y)) {
      const y2 = this.wy(26);
      if (b.canDeploy(this.team, c.id, x, y2)) return { cardId: c.id, x, y: y2, defense: false };
      return null;
    }
    return { cardId: c.id, x, y, defense: false };
  }
}
