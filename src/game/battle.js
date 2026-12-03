// Core battle simulation. Fully headless: it knows nothing about rendering or audio and
// communicates through an event list. Every player action (human, AI or a future network peer)
// enters through issue() as a command, which makes the simulation lockstep-friendly.
import {
  ARENA_W, ARENA_H, RIVER_TOP, RIVER_BOTTOM, MATCH_TIME, DOUBLE_ELIXIR_AT, OVERTIME, ELIXIR_RATE,
  DEPLOY_TIME, TOWER_SPELL_FACTOR, SIM_DT,
} from '../core/config.js';
import { RNG } from '../core/rng.js';
import { dist, angleTo, rotateTowards, angleDiff } from '../core/math.js';
import { UNITS } from '../data/units.js';
import { CARDS } from '../data/cards.js';
import { PlayerState } from './deck.js';
import { createTowers, TOWER_STATS } from './towers.js';
import { nextWaypoint, slideMove, isWalkable, resolveIllegal } from './navigation.js';

const INTRO_TIME = 2.6;

// Weapon -> projectile behaviour
const WEAPON_PROJ = {
  rifle: { kind: 'bullet', speed: 30 }, smg: { kind: 'bullet', speed: 30 }, pistol: { kind: 'bullet', speed: 30 },
  mg: { kind: 'bullet', speed: 34 }, sniper: { kind: 'bullet', speed: 60 }, drone_gun: { kind: 'bullet', speed: 30 },
  sentry: { kind: 'bullet', speed: 34 },
  rocket: { kind: 'rocket', speed: 10 }, heli_rockets: { kind: 'rocket', speed: 12 }, jet_missile: { kind: 'rocket', speed: 16 },
  cannon_light: { kind: 'shell', speed: 20 }, cannon_heavy: { kind: 'shell', speed: 18 },
  tower_cannon: { kind: 'shell', speed: 17 }, king_gun: { kind: 'shell', speed: 19 },
  artillery: { kind: 'mortar', speed: 9 },
};

export class Battle {
  constructor({ playerDeck, enemyDeck, seed = 12345, biome = 'woodland' }) {
    this.rng = new RNG(seed);
    this.biome = biome;
    this.nextId = 1;
    this.time = 0;            // seconds since the battle began (after intro)
    this.introT = INTRO_TIME;
    this.tick = 0;
    this.phase = 'intro';     // intro | regulation | overtime | ended
    this.result = null;       // { winner: 0|1|-1, reason }
    this.players = [new PlayerState(0, playerDeck, this.rng), new PlayerState(1, enemyDeck, this.rng)];
    this.crowns = [0, 0];
    this.units = [];
    this.projectiles = [];
    this.spells = [];
    this.events = [];
    this.commands = [];
    this.towers = [...createTowers(this, 0), ...createTowers(this, 1)];
  }

  // ---------- queries ----------
  get remaining() {
    if (this.phase === 'overtime') return Math.max(0, MATCH_TIME + OVERTIME - this.time);
    return Math.max(0, MATCH_TIME - this.time);
  }
  get elixirMultiplier() {
    if (this.phase === 'overtime') return 2;
    if (this.phase === 'regulation' && this.remaining <= DOUBLE_ELIXIR_AT) return 2;
    return 1;
  }
  towersOf(team) { return this.towers.filter((t) => t.team === team); }
  kingOf(team) { return this.towers.find((t) => t.team === team && t.kind === 'king'); }
  laneTower(team, lane) { return this.towers.find((t) => t.team === team && t.lane === lane); }
  emit(e) { this.events.push(e); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  // Team-relative y: 0 at own back line, ARENA_H at enemy back line... we use "forward" distance.
  relY(team, y) { return team === 0 ? y : ARENA_H - y; }

  canDeploy(team, cardId, x, y) {
    const card = CARDS[cardId];
    if (!card) return false;
    if (x < 0.5 || x > ARENA_W - 0.5 || y < 0.5 || y > ARENA_H - 0.5) return false;
    if (card.type === 'spell') return true;
    // Never on top of a standing tower
    for (const t of this.towers) {
      if (!t.alive) continue;
      const half = t.kind === 'king' ? 2.1 : 1.6;
      if (Math.abs(x - t.x) < half && Math.abs(y - t.y) < half) return false;
    }
    if (!isWalkable(x, y, 0.3)) return false;
    if (card.anywhere) return true;
    const ry = this.relY(team, y);
    if (ry >= RIVER_BOTTOM + 0.5) return true;
    // Pocket: if the opposing lane tower fell, you may deploy deeper in that lane.
    const enemy = 1 - team;
    const lane = x < ARENA_W / 2 ? 0 : 1;
    const lt = this.laneTower(enemy, lane);
    if (lt && !lt.alive && ry >= 11.5 && ry <= RIVER_TOP) return true;
    return false;
  }

  // Deploy zone rectangles (for rendering forbidden areas) in world coords for a team.
  deployZones(team) {
    const zones = [];
    const enemy = 1 - team;
    const own = team === 0 ? { x0: 0, y0: RIVER_BOTTOM + 0.5, x1: ARENA_W, y1: ARENA_H } : { x0: 0, y0: 0, x1: ARENA_W, y1: RIVER_TOP - 0.5 };
    zones.push(own);
    for (const lane of [0, 1]) {
      const lt = this.laneTower(enemy, lane);
      if (lt && !lt.alive) {
        const x0 = lane === 0 ? 0 : ARENA_W / 2, x1 = lane === 0 ? ARENA_W / 2 : ARENA_W;
        if (team === 0) zones.push({ x0, y0: 11.5, x1, y1: RIVER_TOP });
        else zones.push({ x0, y0: RIVER_BOTTOM, x1, y1: ARENA_H - 11.5 });
      }
    }
    return zones;
  }

  // ---------- commands ----------
  issue(cmd) {
    // cmd: { team, cardId, x, y }
    const p = this.players[cmd.team];
    const card = CARDS[cmd.cardId];
    if (this.phase === 'intro' || this.phase === 'ended') return { ok: false, reason: 'Not now' };
    if (!card || !p.hand.includes(cmd.cardId)) return { ok: false, reason: 'Card not in hand' };
    if (p.elixir < card.cost) return { ok: false, reason: 'Not enough elixir' };
    if (!this.canDeploy(cmd.team, cmd.cardId, cmd.x, cmd.y)) return { ok: false, reason: 'Invalid placement' };
    p.elixir -= card.cost;
    this.commands.push({ ...cmd, tick: this.tick });
    return { ok: true };
  }

  executeCommand(cmd) {
    const p = this.players[cmd.team];
    const card = CARDS[cmd.cardId];
    p.useCard(cmd.cardId);
    p.stats.elixirSpent += card.cost;
    p.stats.cardsPlayed++;
    this.emit({ type: 'deploy', team: cmd.team, cardId: cmd.cardId, x: cmd.x, y: cmd.y, card });
    if (card.type === 'spell') { this.castSpell(cmd.team, card, cmd.x, cmd.y); return; }
    const flip = cmd.team === 0 ? 1 : -1;
    if (card.group) {
      for (const [uid, ox, oy] of card.group) this.spawnUnit(uid, cmd.team, cmd.x + ox, cmd.y + oy * flip, { card });
    } else {
      card.formation.forEach(([ox, oy], i) => {
        this.spawnUnit(card.unit, cmd.team, cmd.x + ox, cmd.y + oy * flip, { card, airdrop: card.airdrop, stagger: i * 0.12 });
      });
    }
    p.stats.unitsDeployed += card.group ? card.group.length : card.formation.length;
  }

  spawnUnit(unitId, team, x, y, opts = {}) {
    const def = UNITS[unitId];
    const u = {
      id: this.nextId++, type: 'unit', def, team, x, y,
      hp: def.hp, maxHp: def.hp, radius: def.radius, mass: def.mass,
      flying: def.flying, building: def.building, alive: true,
      target: null, attacking: false, cd: 0, windup: 0, retargetT: 0,
      facing: team === 0 ? -Math.PI / 2 : Math.PI / 2, turretAngle: team === 0 ? -Math.PI / 2 : Math.PI / 2,
      moving: false, stun: 0, hitFlash: 0, lastFire: -10, recoil: 0, age: 0,
      deployT: opts.noDeploy ? 0 : DEPLOY_TIME, dropT: 0, spawnT: def.spawnEvery || 0, healT: 0.5,
      animT: this.rng.next() * 10, untargetable: false, lastHealed: -10,
    };
    if (opts.airdrop) { u.dropT = 1.5 + (opts.stagger || 0); u.deployT = 0.25; u.untargetable = true; }
    if (!u.flying && !opts.airdrop && !isWalkable(u.x, u.y, u.radius)) resolveIllegal(u);
    if (def.flyover) { u.deployT = 0.2; u.x = Math.max(0.8, Math.min(ARENA_W - 0.8, x)); u.y = team === 0 ? ARENA_H + 1.5 : -1.5; }
    this.units.push(u);
    this.emit({ type: 'spawn', unit: u });
    return u;
  }

  castSpell(team, card, x, y) {
    const s = card.spell;
    const king = this.kingOf(team);
    const spell = { team, card, kind: s.kind, x, y, t: 0, delay: s.delay, done: false, fromX: king.x, fromY: king.y, bombsDone: 0, bombs: [] };
    if (s.kind === 'airstrike') {
      for (let i = 0; i < s.bombs; i++) {
        const a = this.rng.next() * Math.PI * 2, r = Math.sqrt(this.rng.next()) * (s.radius - s.bombRadius * 0.4);
        spell.bombs.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.9, at: s.delay + (i / s.bombs) * s.duration });
      }
      spell.bombs.sort((a, b) => a.at - b.at);
    }
    this.spells.push(spell);
    this.emit({ type: 'spellCast', spell });
  }

  // ---------- main update ----------
  step() {
    const dt = SIM_DT;
    this.tick++;
    if (this.phase === 'ended') { this.updateProjectiles(dt); this.cleanup(); return; }
    if (this.phase === 'intro') {
      this.introT -= dt;
      if (this.introT <= 0) { this.phase = 'regulation'; this.emit({ type: 'phase', phase: 'regulation' }); }
      return;
    }
    const wasDouble = this.elixirMultiplier;
    this.time += dt;
    if (this.elixirMultiplier !== wasDouble && this.elixirMultiplier === 2) this.emit({ type: 'doubleElixir' });
    for (const p of this.players) p.regen(ELIXIR_RATE * this.elixirMultiplier * dt);

    for (const c of this.commands) this.executeCommand(c);
    this.commands.length = 0;

    for (const t of this.towers) if (t.alive) this.updateTower(t, dt);
    for (const u of this.units) if (u.alive) this.updateUnit(u, dt);
    this.resolveCollisions();
    this.updateProjectiles(dt);
    this.updateSpells(dt);
    this.cleanup();
    this.checkTime();
  }

  cleanup() {
    if (this.units.some((u) => !u.alive)) this.units = this.units.filter((u) => u.alive);
    if (this.projectiles.some((p) => p.done)) this.projectiles = this.projectiles.filter((p) => !p.done);
    if (this.spells.some((s) => s.done)) this.spells = this.spells.filter((s) => !s.done);
  }

  checkTime() {
    if (this.phase === 'regulation' && this.time >= MATCH_TIME) {
      if (this.crowns[0] !== this.crowns[1]) this.end(this.crowns[0] > this.crowns[1] ? 0 : 1, 'time');
      else { this.phase = 'overtime'; this.emit({ type: 'phase', phase: 'overtime' }); }
    } else if (this.phase === 'overtime') {
      if (this.crowns[0] !== this.crowns[1]) this.end(this.crowns[0] > this.crowns[1] ? 0 : 1, 'suddendeath');
      else if (this.time >= MATCH_TIME + OVERTIME) {
        // Tiebreaker: the side whose weakest tower has less health loses.
        const low = (team) => Math.min(...this.towersOf(team).filter((t) => t.alive).map((t) => t.hp / 1));
        const a = low(0), b = low(1);
        if (Math.abs(a - b) < 1) this.end(-1, 'draw');
        else this.end(a > b ? 0 : 1, 'tiebreak');
      }
    }
  }

  end(winner, reason) {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.result = { winner, reason };
    this.emit({ type: 'end', winner, reason });
  }

  // ---------- targeting helpers ----------
  canTarget(attacker, e, targets) {
    if (!e.alive || e.team === attacker.team || e.untargetable) return false;
    if (targets === 'buildings') return e.building;
    if (e.flying) return targets === 'all';
    return true;
  }

  isValidTarget(u, e) {
    return e && e.alive && !e.untargetable && this.canTarget(u, e, u.def.targets);
  }

  edgeDist(a, b) { return dist(a.x, a.y, b.x, b.y) - b.radius - a.radius; }

  findTarget(u) {
    const def = u.def;
    let best = null, bestD = Infinity;
    const scan = (e) => {
      if (!this.canTarget(u, e, def.targets)) return;
      const cd = dist(u.x, u.y, e.x, e.y);
      if (def.minRange && cd < def.minRange) return;
      const d = cd - e.radius;
      if (d <= def.sight && d < bestD) { bestD = d; best = e; }
    };
    for (const e of this.units) scan(e);
    for (const t of this.towers) scan(t);
    if (best) return best;
    return this.defaultTarget(u);
  }

  // When nothing is in sight, troops march on the lane tower (or the HQ once it has fallen).
  defaultTarget(u) {
    const enemy = 1 - u.team;
    if (u.def.targets === 'buildings') {
      let best = null, bd = Infinity;
      for (const e of [...this.towers, ...this.units]) {
        if (!e.alive || e.team !== enemy || !e.building) continue;
        const d = dist(u.x, u.y, e.x, e.y) + (e.type === 'unit' ? 2 : 0);
        if (d < bd) { bd = d; best = e; }
      }
      // Prefer lane progression for towers so tanks don't wander diagonally across the map.
      const lt = this.laneTower(enemy, u.x < ARENA_W / 2 ? 0 : 1);
      if (best && best.type === 'tower' && lt && lt.alive) return lt;
      return best;
    }
    const lane = u.x < ARENA_W / 2 ? 0 : 1;
    const lt = this.laneTower(enemy, lane);
    if (lt && lt.alive) return lt;
    return this.kingOf(enemy);
  }

  // ---------- towers ----------
  updateTower(t, dt) {
    t.cd = Math.max(0, t.cd - dt);
    t.hitFlash = Math.max(0, t.hitFlash - dt);
    t.recoil = Math.max(0, t.recoil - dt * 4);
    if (t.stun > 0) { t.stun -= dt; return; }
    if (!t.active) return;
    const s = t.def;
    if (t.target && (!t.target.alive || t.target.untargetable || dist(t.x, t.y, t.target.x, t.target.y) - t.target.radius > s.range)) t.target = null;
    if (!t.target) {
      let best = null, bd = Infinity;
      for (const e of this.units) {
        if (!e.alive || e.team === t.team || e.untargetable) continue;
        const d = dist(t.x, t.y, e.x, e.y) - e.radius;
        if (d <= s.range && d < bd) { bd = d; best = e; }
      }
      t.target = best;
    }
    if (t.target) {
      const a = angleTo(t.x, t.y, t.target.x, t.target.y);
      t.turretAngle = rotateTowards(t.turretAngle, a, 7 * dt);
      if (t.cd <= 0 && Math.abs(angleDiff(t.turretAngle, a)) < 0.3) {
        t.cd = s.hitSpeed;
        this.fire(t, t.target, s.weapon, s.damage, 0);
      }
    }
  }

  // ---------- units ----------
  updateUnit(u, dt) {
    const def = u.def;
    u.animT += dt;
    u.hitFlash = Math.max(0, u.hitFlash - dt);
    u.recoil = Math.max(0, u.recoil - dt * 5);
    if (u.dropT > 0) {
      u.dropT -= dt;
      if (u.dropT <= 0) { u.untargetable = false; if (!isWalkable(u.x, u.y, u.radius)) resolveIllegal(u); this.emit({ type: 'landed', unit: u }); }
      return;
    }
    if (u.deployT > 0) { u.deployT -= dt; u.moving = false; return; }
    u.age += dt;
    if (def.lifetime) {
      u.hp -= (u.maxHp / def.lifetime) * dt;
      if (u.hp <= 0) { this.kill(u, null); return; }
    }
    u.cd = Math.max(0, u.cd - dt);
    if (u.stun > 0) { u.stun -= dt; u.moving = false; return; }

    if (def.heal) this.updateHeal(u, dt);
    if (def.spawnEvery) {
      u.spawnT -= dt;
      if (u.spawnT <= 0) {
        u.spawnT = def.spawnEvery;
        const back = u.team === 0 ? 1 : -1;
        for (let i = 0; i < def.spawnCount; i++) {
          const s = this.spawnUnit(def.spawnUnit, u.team, u.x + (i - (def.spawnCount - 1) / 2) * 0.6, u.y + back * (u.radius + 0.4), { noDeploy: false });
          s.deployT = 0.4;
        }
        this.emit({ type: 'unload', unit: u });
      }
    }
    if (def.flyover) { this.updateJet(u, dt); return; }

    // --- target management ---
    if (u.target && !this.isValidTarget(u, u.target)) { u.target = null; u.attacking = false; }
    u.retargetT -= dt;
    if (u.target && u.attacking) {
      // keep attacking while the target stays roughly in range
      if (this.edgeDist(u, u.target) > def.range + 0.6) { u.attacking = false; u.target = null; }
    }
    if (!u.target || (!u.attacking && u.retargetT <= 0)) {
      u.target = this.findTarget(u);
      u.retargetT = 0.25;
    }
    const tgt = u.target;
    if (!tgt) { u.moving = false; return; }

    const d = this.edgeDist(u, tgt);
    const centerD = dist(u.x, u.y, tgt.x, tgt.y);
    const inRange = d <= def.range && (!def.minRange || centerD >= def.minRange);
    const aim = angleTo(u.x, u.y, tgt.x, tgt.y);
    const sightTarget = d <= def.sight || tgt.type === 'tower';

    if (inRange) {
      u.moving = false;
      if (def.turret) u.turretAngle = rotateTowards(u.turretAngle, aim, 5 * dt);
      else u.facing = rotateTowards(u.facing, aim, 9 * dt);
      if (!u.attacking) { u.attacking = true; u.windup = def.firstHit; }
      u.windup -= dt;
      const aligned = Math.abs(angleDiff(def.turret ? u.turretAngle : u.facing, aim)) < 0.3;
      if (u.windup <= 0 && u.cd <= 0 && aligned) {
        u.cd = def.hitSpeed;
        this.fire(u, tgt, def.weapon, def.damage, def.splash);
      }
      return;
    }
    u.attacking = false;
    if (def.building || def.speed === 0) { u.moving = false; return; }

    // --- movement ---
    let gx = tgt.x, gy = tgt.y;
    if (def.follower && (tgt.type === 'tower' && d > def.sight)) {
      const f = this.followTarget(u);
      if (f) { gx = f.x; gy = f.y; if (dist(u.x, u.y, gx, gy) < 0.35) { u.moving = false; return; } }
    }
    let wp = u.flying ? { x: gx, y: gy } : nextWaypoint(u.x, u.y, gx, gy, u.radius);
    const want = angleTo(u.x, u.y, wp.x, wp.y);
    const isVehicle = def.kind === 'vehicle';
    u.facing = rotateTowards(u.facing, want, (isVehicle ? 3.2 : u.flying ? 4 : 10) * dt);
    if (def.turret) u.turretAngle = rotateTowards(u.turretAngle, sightTarget && tgt ? aim : u.facing, 3 * dt);
    let speed = def.speed;
    if (isVehicle) speed *= Math.max(0.25, Math.cos(angleDiff(u.facing, want)));
    const step = speed * dt;
    const mx = isVehicle ? Math.cos(u.facing) : Math.cos(want);
    const my = isVehicle ? Math.sin(u.facing) : Math.sin(want);
    slideMove(u, u.x + mx * step, u.y + my * step);
    u.moving = true;
  }

  followTarget(u) {
    let best = null, bd = 8;
    for (const o of this.units) {
      if (o === u || !o.alive || o.team !== u.team || o.flying || o.building || o.def.follower || o.deployT > 0 || o.dropT > 0) continue;
      const d = dist(u.x, u.y, o.x, o.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) return null;
    const back = u.team === 0 ? 1 : -1;
    return { x: best.x, y: best.y + back * (best.radius + u.radius + 0.5) };
  }

  updateHeal(u, dt) {
    u.healT -= dt;
    if (u.healT > 0) return;
    u.healT = 0.5;
    let healed = false;
    for (const o of this.units) {
      if (!o.alive || o.team !== u.team || o.building || o.hp >= o.maxHp) continue;
      if (dist(u.x, u.y, o.x, o.y) <= u.def.healRadius) {
        o.hp = Math.min(o.maxHp, o.hp + u.def.heal * 0.5);
        o.lastHealed = this.time;
        healed = true;
      }
    }
    if (healed) this.emit({ type: 'heal', unit: u });
  }

  updateJet(u, dt) {
    const dir = u.team === 0 ? -1 : 1;
    u.facing = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
    u.y += dir * u.def.speed * dt;
    u.moving = true;
    if ((dir < 0 && u.y < -2.5) || (dir > 0 && u.y > ARENA_H + 2.5)) { u.alive = false; this.emit({ type: 'exit', unit: u }); return; }
    if (u.cd > 0) return;
    // Prefer air targets, then anything ahead within range.
    let best = null, bd = Infinity;
    const consider = (e) => {
      if (!this.canTarget(u, e, 'all')) return;
      const ahead = (e.y - u.y) * dir;
      if (ahead < -0.5) return;
      const d = dist(u.x, u.y, e.x, e.y) - e.radius - (e.flying ? 2 : 0);
      if (d <= u.def.range && d < bd) { bd = d; best = e; }
    };
    for (const e of this.units) consider(e);
    for (const t of this.towers) consider(t);
    if (best) { u.cd = u.def.hitSpeed; this.fire(u, best, u.def.weapon, u.def.damage, u.def.splash); }
  }

  // ---------- combat ----------
  fire(src, target, weapon, damage, splash) {
    src.lastFire = this.time;
    src.recoil = 1;
    const proj = WEAPON_PROJ[weapon];
    const angle = angleTo(src.x, src.y, target.x, target.y);
    this.emit({ type: 'fire', weapon, src, target, x: src.x, y: src.y, angle });
    if (weapon === 'flame') { this.flameAttack(src, target, damage); return; }
    const p = {
      kind: proj.kind, weapon, team: src.team, src, target,
      x: src.x + Math.cos(angle) * (src.radius * 0.9), y: src.y + Math.sin(angle) * (src.radius * 0.9),
      sx: src.x, sy: src.y, tx: target.x, ty: target.y, z: src.flying ? 1 : 0.2,
      speed: proj.speed, damage, splash, layerFlying: target.flying, bonus: src.def.bonusVsArmored || 1,
      t: 0, dur: 0, done: false, fromAir: src.flying, angle,
    };
    if (src.type === 'tower') p.z = src.kind === 'king' ? 2.6 : 1.8;
    if (p.kind === 'mortar') {
      p.dur = 0.9 + dist(src.x, src.y, target.x, target.y) / p.speed;
    }
    this.projectiles.push(p);
  }

  flameAttack(src, target, damage) {
    // Cone of fire: damages ground enemies in front within range + splash.
    const def = src.def;
    const a = angleTo(src.x, src.y, target.x, target.y);
    const reach = def.range + src.radius + 0.6;
    const all = [...this.units, ...this.towers];
    for (const e of all) {
      if (!e.alive || e.team === src.team || e.flying || e.untargetable) continue;
      const d = dist(src.x, src.y, e.x, e.y) - e.radius;
      if (d > reach) continue;
      const da = Math.abs(angleDiff(a, angleTo(src.x, src.y, e.x, e.y)));
      if (e === target || da < 0.55 || d < 0.6) this.damage(e, damage, src.team, { src });
    }
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.done) continue;
      if (p.kind === 'mortar') {
        p.t += dt;
        const k = Math.min(1, p.t / p.dur);
        p.x = p.sx + (p.tx - p.sx) * k;
        p.y = p.sy + (p.ty - p.sy) * k;
        p.z = 0.4 + Math.sin(k * Math.PI) * (2.5 + p.dur * 1.2);
        if (k >= 1) this.impact(p);
        continue;
      }
      if (p.target && p.target.alive) { p.tx = p.target.x; p.ty = p.target.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      p.angle = Math.atan2(dy, dx);
      if (p.kind === 'rocket') p.speed = Math.min(p.speed * (1 + dt * 1.5), 26);
      if (d <= step + 0.05) { p.x = p.tx; p.y = p.ty; this.impact(p); }
      else { p.x += (dx / d) * step; p.y += (dy / d) * step; }
    }
  }

  impact(p) {
    p.done = true;
    if (this.phase === 'ended') { this.emit({ type: 'impact', proj: p, x: p.tx, y: p.ty }); return; }
    this.emit({ type: 'impact', proj: p, x: p.tx, y: p.ty });
    if (p.splash > 0) {
      const layerFlying = p.kind === 'mortar' ? false : p.layerFlying;
      const all = [...this.units, ...this.towers];
      for (const e of all) {
        if (!e.alive || e.team === p.team || e.untargetable) continue;
        if (!!e.flying !== !!layerFlying) continue;
        if (p.src && p.src.def && p.src.def.targets === 'buildings' && e !== p.target && e.type === 'tower') continue;
        if (dist(p.tx, p.ty, e.x, e.y) - e.radius <= p.splash) this.damage(e, p.damage, p.team, { bonus: p.bonus, src: p.src });
      }
    } else if (p.target && p.target.alive && !p.target.untargetable) {
      this.damage(p.target, p.damage, p.team, { bonus: p.bonus, src: p.src });
    }
  }

  damage(e, amount, team, { bonus = 1, spell = false, src = null } = {}) {
    if (!e.alive) return;
    if (e.def.armored && bonus > 1) amount *= bonus;
    if (e.type === 'tower' && spell) amount *= TOWER_SPELL_FACTOR;
    amount = Math.round(amount);
    const dealt = Math.min(amount, e.hp);
    e.hp -= amount;
    e.hitFlash = 0.12;
    e.lastHit = this.time;
    if (team >= 0) this.players[team].stats.damageDealt += Math.max(0, Math.round(dealt));
    if (e.type === 'tower') {
      if (e.kind === 'king' && !e.active) { e.active = true; this.emit({ type: 'kingActivated', tower: e }); }
      this.emit({ type: 'towerHit', tower: e, amount });
    }
    if (e.hp <= 0) this.kill(e, team);
  }

  kill(e, byTeam) {
    if (!e.alive) return;
    e.alive = false;
    e.hp = 0;
    if (e.type === 'tower') {
      this.emit({ type: 'towerDestroyed', tower: e });
      const other = 1 - e.team;
      if (byTeam !== null && byTeam >= 0) this.players[byTeam].stats.towersDestroyed++;
      if (e.kind === 'king') {
        this.crowns[other] = 3;
        for (const t of this.towersOf(e.team)) if (t.alive) { t.alive = false; t.hp = 0; this.emit({ type: 'towerDestroyed', tower: t, chain: true }); }
        this.end(other, 'king');
      } else {
        this.crowns[other]++;
        const k = this.kingOf(e.team);
        if (k.alive && !k.active) { k.active = true; this.emit({ type: 'kingActivated', tower: k }); }
      }
      return;
    }
    if (byTeam !== null && byTeam >= 0) this.players[byTeam].stats.kills++;
    this.emit({ type: 'death', unit: e });
    if (e.def.deathSpawn) {
      for (let i = 0; i < e.def.deathSpawnCount; i++) {
        const a = (i / e.def.deathSpawnCount) * Math.PI * 2;
        const s = this.spawnUnit(e.def.deathSpawn, e.team, e.x + Math.cos(a) * 0.5, e.y + Math.sin(a) * 0.5, {});
        s.deployT = 0.5;
      }
    }
  }

  // ---------- spells ----------
  updateSpells(dt) {
    for (const s of this.spells) {
      s.t += dt;
      const def = s.card.spell;
      if (s.kind === 'airstrike') {
        while (s.bombsDone < s.bombs.length && s.t >= s.bombs[s.bombsDone].at) {
          const b = s.bombs[s.bombsDone++];
          this.areaDamage(s.team, b.x, b.y, def.bombRadius, def.damage, {});
          this.emit({ type: 'bomb', x: b.x, y: b.y, team: s.team });
        }
        if (s.bombsDone >= s.bombs.length) s.done = true;
        continue;
      }
      if (s.t >= s.delay) {
        s.done = true;
        this.areaDamage(s.team, s.x, s.y, def.radius, def.damage, { stun: def.stun });
        this.emit({ type: 'spellImpact', spell: s });
      }
    }
  }

  areaDamage(team, x, y, radius, damage, { stun = 0 } = {}) {
    const all = [...this.units, ...this.towers];
    for (const e of all) {
      if (!e.alive || e.team === team || e.untargetable) continue;
      if (dist(x, y, e.x, e.y) - e.radius * 0.7 > radius) continue;
      if (stun) {
        e.stun = Math.max(e.stun || 0, stun);
        e.attacking = false;
        e.cd = Math.max(e.cd, e.def.hitSpeed * 0.5);
      }
      this.damage(e, damage, team, { spell: true });
    }
  }

  // ---------- physics ----------
  resolveCollisions() {
    const us = this.units;
    const n = us.length;
    for (let i = 0; i < n; i++) {
      const a = us[i];
      if (!a.alive || a.dropT > 0 || a.def.flyover) continue;
      for (let j = i + 1; j < n; j++) {
        const b = us[j];
        if (!b.alive || b.dropT > 0 || b.def.flyover || a.flying !== b.flying) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const r = (a.radius + b.radius) * 0.92;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        let d = Math.sqrt(d2);
        let nx, ny;
        if (d < 1e-4) { const ang = this.rng.next() * Math.PI * 2; nx = Math.cos(ang); ny = Math.sin(ang); d = 0; } else { nx = dx / d; ny = dy / d; }
        const overlap = (r - d) * 0.5;
        const ma = a.building ? 1e6 : a.mass, mb = b.building ? 1e6 : b.mass;
        const ta = mb / (ma + mb), tb = ma / (ma + mb);
        if (!a.building) slideMove(a, a.x - nx * overlap * ta, a.y - ny * overlap * ta);
        if (!b.building) slideMove(b, b.x + nx * overlap * tb, b.y + ny * overlap * tb);
      }
      // Ground units cannot pass through standing towers
      if (!a.flying && !a.building) {
        for (const t of this.towers) {
          if (!t.alive) continue;
          const dx = a.x - t.x, dy = a.y - t.y;
          const r = t.radius + a.radius * 0.8;
          const d2 = dx * dx + dy * dy;
          if (d2 < r * r) {
            const d = Math.sqrt(d2) || 0.001;
            // push out tangentially-biased so units slide around
            slideMove(a, t.x + (dx / d) * r, t.y + (dy / d) * r);
          }
        }
      }
    }
  }
}

export { TOWER_STATS };
