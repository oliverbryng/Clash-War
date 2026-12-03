// Draws the battle: arena, towers, president, units, projectiles and effects.
// Consumes simulation events to trigger visuals, sounds and president reactions.
import { ARENA_Y, TILE_W, TILE_H, VIEW_W, RIVER_TOP, RIVER_BOTTOM, BRIDGES, ARENA_H, TEAM_COLORS, DEPTH } from '../core/config.js';
import { ASSETS, getArena, flashOf } from '../art/assets.js';
import { President } from '../art/president.js';
import { Effects } from './effects.js';
import { vrand } from '../core/rng.js';
import { dist } from '../core/math.js';
import { audio } from '../core/audio.js';
import { roundRect, ellipse } from '../art/paint.js';

const SX = (x) => x * TILE_W;
const SY = (y) => ARENA_Y + y * TILE_H;
const screenAngle = (a) => Math.atan2(Math.sin(a) * DEPTH, Math.cos(a));

const ALT = { attack_heli: 36, fighter_jet: 52, drone: 26 };
export const INF_SCALE = 1.32; // infantry draw scale for readability
const MUZZLE = { rifle: 13, smg: 9, pistol: 8, mg: 16, sniper: 17, rocket: 14, flame: 13, drone_gun: 6, sentry: 15,
  cannon_light: 26, cannon_heavy: 38, artillery: 40, heli_rockets: 14, jet_missile: 10 };
const WEAPON_SFX = { rifle: 'rifle', smg: 'smg', pistol: 'pistol', mg: 'mg', sniper: 'sniper', rocket: 'rocketLaunch', heli_rockets: 'rocketLaunch', jet_missile: 'missileLaunch',
  cannon_light: 'cannon', cannon_heavy: 'bigCannon', artillery: 'artillery', tower_cannon: 'towerCannon', king_gun: 'kingGun', drone_gun: 'smg', sentry: 'mg', flame: 'flame' };

export class BattleRenderer {
  constructor(battle, settings) {
    this.b = battle;
    this.settings = settings;
    this.arena = getArena(battle.biome);
    this.towerArt = ASSETS.towers[battle.biome];
    this.fx = new Effects();
    this.fx.quality = settings.particles === 'low' ? 0.5 : 1;
    this.presidents = [new President(0), new President(1)];
    this.corpses = [];
    this.wrecks = [];
    this.fallers = [];
    this.shake = 0;
    this.t = 0;
    this.smokeT = 0;
    this.towerShake = new Map();
    this.deployRings = [];
    this.rotor = 0;
    this.trailT = 0;
    this.bombers = [];
    this.alarm = [0, 0];
  }

  addShake(v) { if (this.settings.shake) this.shake = Math.min(14, this.shake + v); }

  // ---------- event handling ----------
  handleEvents(events) {
    for (const e of events) {
      switch (e.type) {
        case 'fire': this.onFire(e); break;
        case 'impact': this.onImpact(e); break;
        case 'death': this.onDeath(e.unit); break;
        case 'exit': audio.play('jetFlyby', { vol: 0.5 }); break;
        case 'towerHit': {
          this.towerShake.set(e.tower.id, 0.15);
          const pres = this.presidents[e.tower.team];
          if (e.tower.kind === 'king' && Math.random() < 0.25) pres.set('angry', 1.4, 'angry');
          break;
        }
        case 'towerDestroyed': this.onTowerDestroyed(e.tower, e.chain); break;
        case 'deploy': this.onDeploy(e); break;
        case 'spawn': break;
        case 'landed': { this.fx.dustPuff(SX(e.unit.x), SY(e.unit.y), 0.8); break; }
        case 'unload': audio.play('door', { vol: 0.5 }); break;
        case 'heal': this.fx.heal(SX(e.unit.x), SY(e.unit.y)); audio.play('heal', { vol: 0.25 }); break;
        case 'spellCast': this.onSpellCast(e.spell); break;
        case 'spellImpact': this.onSpellImpact(e.spell); break;
        case 'bomb': {
          this.fx.explosion(SX(e.x), SY(e.y), 0.95); this.addShake(3.5); audio.play('explosion', { vol: 0.7, pitch: vrand(0.85, 1.1) });
          break;
        }
        case 'kingActivated': {
          const p = this.presidents[e.tower.team];
          p.set('alert', 1.6, 'activate');
          this.alarm[e.tower.team] = 3;
          audio.play('alarm', { vol: 0.5 });
          break;
        }
        case 'end': this.onEnd(e); break;
      }
    }
  }

  muzzlePos(src) {
    if (src.type === 'tower') {
      const art = src.kind === 'king' ? this.towerArt.king[src.team] : this.towerArt.cannon[src.team];
      const h = src.kind === 'king' ? art.height + 18 : art.height;
      const len = src.kind === 'king' ? 50 : 38;
      const a = src.turretAngle;
      return { x: SX(src.x) + Math.cos(a) * len, y: SY(src.y) - h + Math.sin(a) * len * DEPTH, z: 0 };
    }
    const alt = ALT[src.def.id] || 0;
    const a = src.def.turret ? src.turretAngle : src.facing;
    const len = (MUZZLE[src.def.weapon] || 10) * (src.def.id === 'heavy_gunner' ? 1.2 : 1) * (src.def.kind === 'infantry' ? INF_SCALE : 1);
    return { x: SX(src.x) + Math.cos(a) * len, y: SY(src.y) + Math.sin(a) * len * DEPTH - alt - 4, z: 0 };
  }

  onFire(e) {
    const src = e.src;
    const m = this.muzzlePos(src);
    const sa = screenAngle(src.type === 'tower' || src.def.turret ? src.turretAngle : src.facing);
    const w = e.weapon;
    const big = { cannon_light: 1.6, cannon_heavy: 2.2, artillery: 2.4, tower_cannon: 1.8, king_gun: 1.9, rocket: 1.2, heli_rockets: 1.0, jet_missile: 1.0 }[w] || 0.8;
    if (w === 'flame') {
      this.fx.flame(m.x, m.y + 4, sa, 4);
    } else {
      this.fx.muzzle(m.x, m.y, sa, big);
    }
    if (big >= 1.6) this.addShake(big * 0.4);
    const onScreen = true;
    if (onScreen) audio.play(WEAPON_SFX[w] || 'rifle', { vol: src.type === 'tower' ? 0.55 : 0.4, pitch: vrand(0.92, 1.08), throttle: w === 'mg' || w === 'sentry' ? 0.06 : 0.03 });
    if (w === 'sniper') this.fx.tracer(m.x, m.y, SX(e.target.x), SY(e.target.y) - (ALT[e.target.def?.id] || 6), '#fff6d0', 1.6, 0.12);
  }

  onImpact(e) {
    const p = e.proj;
    const tgt = p.target;
    const air = p.layerFlying && p.kind !== 'mortar';
    const alt = air && tgt && tgt.def ? (ALT[tgt.def.id] || 30) : 0;
    const x = SX(e.x), y = SY(e.y) - alt - (tgt && tgt.type === 'tower' ? 30 : 4);
    switch (p.kind) {
      case 'bullet': this.fx.smallHit(x, y, tgt && tgt.type === 'tower' ? '#e0d8c0' : '#ffd27a'); break;
      case 'shell': {
        const s = p.weapon === 'cannon_heavy' ? 0.9 : p.weapon === 'king_gun' ? 0.55 : p.weapon === 'tower_cannon' ? 0.5 : 0.6;
        this.fx.explosion(x, y + 4, s, { air, debris: !air });
        audio.play('impact', { vol: 0.35, pitch: vrand(0.9, 1.15), throttle: 0.04 });
        break;
      }
      case 'rocket': this.fx.explosion(x, y + 4, 0.65, { air }); audio.play('explosionSmall', { vol: 0.45, pitch: vrand(0.9, 1.2), throttle: 0.04 }); break;
      case 'mortar': this.fx.explosion(SX(e.x), SY(e.y), 1.25); this.addShake(4); audio.play('explosion', { vol: 0.65 }); break;
    }
  }

  onDeath(u) {
    const def = u.def;
    const x = SX(u.x), y = SY(u.y);
    if (def.kind === 'infantry') {
      this.corpses.push({ sheet: ASSETS.infantry[def.sprite][u.team], x, y, a: screenAngle(u.facing), t: 0 });
      audio.play('death', { vol: 0.3, pitch: vrand(0.85, 1.2), throttle: 0.05 });
      this.fx.dustPuff(x, y, 0.5);
    } else if (def.kind === 'vehicle' || def.kind === 'building') {
      const sheet = ASSETS.vehicles[def.sprite][u.team];
      this.wrecks.push({ img: sheet.wreck, box: sheet.box, x, y, a: def.building ? 0 : screenAngle(u.facing), t: 0, smoke: 0 });
      this.fx.explosion(x, y, def.id === 'battle_tank' ? 1.8 : 1.3);
      this.addShake(def.id === 'battle_tank' ? 8 : 5);
      audio.play('bigExplosion', { vol: 0.75 });
    } else if (def.flying) {
      const alt = ALT[def.id] || 30;
      this.fx.explosion(x, y - alt, def.id === 'drone' ? 0.5 : 1.1, { air: true });
      audio.play(def.id === 'drone' ? 'explosionSmall' : 'explosion', { vol: 0.6 });
      if (def.id !== 'drone') this.fallers.push({ u: { ...u }, x, y, alt, t: 0, spin: vrand(4, 8) * (Math.random() < 0.5 ? -1 : 1), a: screenAngle(u.facing) });
    }
  }

  onTowerDestroyed(t, chain) {
    const x = SX(t.x), y = SY(t.y);
    const n = t.kind === 'king' ? 7 : 4;
    for (let i = 0; i < n; i++) setTimeout(() => {
      this.fx.explosion(x + vrand(-40, 40), y + vrand(-30, 10) - 20, vrand(1.2, 2.0), { debrisColor: '#8a877d' });
      audio.play('bigExplosion', { vol: 0.8, pitch: vrand(0.8, 1.0) });
    }, i * 140 + (chain ? 300 : 0));
    this.addShake(t.kind === 'king' ? 14 : 10);
    audio.play('towerCollapse', { vol: 0.9 });
    const own = this.presidents[t.team], other = this.presidents[1 - t.team];
    if (t.kind === 'cannon' && !chain) { own.set('shock', 2.2, 'shock'); other.set('cheer', 2.2, 'cheer'); }
    if (t.kind === 'king') own.eject();
  }

  onDeploy(e) {
    const card = e.card;
    const x = SX(e.x), y = SY(e.y);
    if (card.type !== 'spell') {
      this.deployRings.push({ x, y, t: 0, team: e.team });
      this.fx.dustPuff(x, y, 1);
      audio.play('deploy', { vol: 0.5 });
      if (e.team === 0 && Math.random() < 0.5) audio.play('radio', { vol: 0.3 });
    } else audio.play('radio', { vol: 0.35 });
  }

  onSpellCast(s) {
    if (s.kind === 'missile') audio.play('missileLaunch', { vol: 0.7 });
    if (s.kind === 'airstrike') { this.bombers.push({ s, t: 0 }); audio.play('jetFlyby', { vol: 0.8 }); }
    if (s.kind === 'emp') audio.play('empCharge', { vol: 0.5 });
  }

  onSpellImpact(s) {
    const x = SX(s.x), y = SY(s.y);
    const r = s.card.spell.radius;
    if (s.kind === 'missile') { this.fx.explosion(x, y, 2.2); this.addShake(10); audio.play('bigExplosion', { vol: 1 }); }
    if (s.kind === 'emp') { this.fx.emp(x, y, r * TILE_W); this.addShake(3); audio.play('emp', { vol: 0.7 }); }
  }

  onEnd(e) {
    if (e.winner >= 0) {
      this.presidents[e.winner].set('cheer', 99, 'win');
    }
  }

  // ---------- update ----------
  update(dt) {
    this.t += dt;
    this.rotor += dt * 40;
    this.fx.update(dt);
    this.shake = Math.max(0, this.shake - dt * 22);
    for (const [k, v] of this.towerShake) { if (v - dt <= 0) this.towerShake.delete(k); else this.towerShake.set(k, v - dt); }
    this.corpses = this.corpses.filter((c) => (c.t += dt) < 3.2);
    this.wrecks = this.wrecks.filter((w) => (w.t += dt) < 6);
    this.deployRings = this.deployRings.filter((r) => (r.t += dt) < 0.8);
    this.alarm = this.alarm.map((a) => Math.max(0, a - dt));
    for (const f of this.fallers) {
      f.t += dt;
      if (f.t > 0.7 && !f.boom) { f.boom = true; this.fx.explosion(f.x + 10, f.y + 6, 1.3); this.addShake(5); audio.play('explosion', { vol: 0.6 }); this.wrecks.push({ img: null, x: f.x, y: f.y, t: 3, smoke: 0 }); }
    }
    this.fallers = this.fallers.filter((f) => !f.boom);
    for (const b of this.bombers) b.t += dt;
    this.bombers = this.bombers.filter((b) => b.t < 3.5);

    // ambient smoke from wrecks / damaged towers / fires
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = 0.12 / this.fx.quality;
      for (const s of this.arena.deco.smoke) if (Math.random() < 0.35) this.fx.smokeColumn(s.x, s.y);
      for (const f of this.arena.deco.fires) if (Math.random() < 0.6) this.fx.fire(f.x, f.y, 0.7);
      for (const w of this.wrecks) if (Math.random() < 0.5) { this.fx.smokeColumn(w.x, w.y - 6); if (w.t < 3) this.fx.fire(w.x, w.y - 4, 0.8); }
      for (const t of this.b.towers) {
        const frac = t.hp / t.maxHp;
        const x = SX(t.x), y = SY(t.y) - (t.kind === 'king' ? 50 : 40);
        if (!t.alive) { if (Math.random() < 0.5) this.fx.smokeColumn(x + vrand(-20, 20), y + 30); }
        else if (frac < 0.5 && Math.random() < (0.6 - frac)) this.fx.smokeColumn(x + vrand(-25, 25), y, true);
        if (t.alive && frac < 0.25 && Math.random() < 0.5) this.fx.fire(x + vrand(-20, 20), y + 10, 0.9);
      }
    }
    // rocket trails
    this.trailT -= dt;
    if (this.trailT <= 0) {
      this.trailT = 0.025;
      for (const p of this.b.projectiles) {
        if (p.kind === 'rocket') { const h = this.projHeight(p); this.fx.trailPuff(SX(p.x), SY(p.y), h); }
        else if (p.kind === 'mortar') this.fx.trailPuff(SX(p.x), SY(p.y), p.z * 22, false);
      }
      for (const s of this.b.spells) if (s.kind === 'missile') { const m = this.missilePos(s); this.fx.trailPuff(m.x, m.y + m.h, m.h, true); }
      // vehicle exhaust
      for (const u of this.b.units) if (u.def.kind === 'vehicle' && u.moving && Math.random() < 0.3) {
        const a = u.facing;
        this.fx.spawn({ x: SX(u.x) - Math.cos(a) * 28, y: SY(u.y) - Math.sin(a) * 20, z: 4, vz: 10, life: 0.8, size: 4, grow: 12, tex: this.fx.tex.dark[0], alpha: 0.35, layer: 1 });
      }
    }
    // presidents
    for (const team of [0, 1]) {
      const king = this.b.kingOf(team);
      const pres = this.presidents[team];
      let alertTarget = null;
      if (king.alive && king.target) alertTarget = { dx: king.target.x - king.x, dy: king.target.y - king.y };
      else {
        const towers = this.b.towersOf(team).filter((t) => t.alive && t.target);
        if (towers.length) alertTarget = { dx: towers[0].target.x - king.x, dy: 0 };
      }
      pres.update(dt, { alertTarget });
    }
  }

  projHeight(p) {
    if (p._d0 === undefined) { p._d0 = Math.max(0.1, dist(p.x, p.y, p.tx, p.ty)); p._h0 = this.heightOf(p.src); }
    const k = 1 - Math.min(1, dist(p.x, p.y, p.tx, p.ty) / p._d0);
    const h1 = p.target ? this.heightOf(p.target) : 4;
    return p._h0 + (h1 - p._h0) * k;
  }

  heightOf(e) {
    if (!e) return 4;
    if (e.type === 'tower') return e.kind === 'king' ? 70 : 50;
    return (ALT[e.def.id] || 0) + (e.def.building ? 12 : 6);
  }

  missilePos(s) {
    const k = Math.min(1, s.t / s.delay);
    const x0 = SX(s.fromX), y0 = SY(s.fromY) - 60, x1 = SX(s.x), y1 = SY(s.y);
    const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
    const h = Math.sin(k * Math.PI) * 160 * (1 - k * 0.3);
    return { x, y: y - h, h, k, ang: Math.atan2((y1 - y0) - Math.cos(k * Math.PI) * 160 * Math.PI * 0.6, x1 - x0) };
  }

  // ---------- drawing ----------
  draw(g) {
    g.save();
    if (this.shake > 0) g.translate(vrand(-1, 1) * this.shake, vrand(-1, 1) * this.shake);
    g.drawImage(this.arena.canvas, 0, 0, this.arena.w, this.arena.h);
    this.drawWater(g);
    this.drawBridges(g);
    this.fx.drawDecals(g);
    this.drawTufts(g);
    this.drawDeployRings(g);
    for (const w of this.wrecks) this.drawWreck(g, w);
    for (const c of this.corpses) this.drawCorpse(g, c);

    // depth-sorted ground entities
    const list = [];
    for (const t of this.b.towers) list.push({ y: t.y + 0.5, k: 'tower', e: t });
    for (const u of this.b.units) if (!u.flying) list.push({ y: u.y, k: 'unit', e: u });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.k === 'tower') this.drawTower(g, it.e);
      else this.drawGroundUnit(g, it.e);
    }
    this.fx.drawParticles(g, 0);
    this.drawProjectiles(g, false);
    // air layer
    const air = this.b.units.filter((u) => u.flying).sort((a, b) => a.y - b.y);
    for (const u of air) this.drawAirShadow(g, u);
    for (const f of this.fallers) this.drawFaller(g, f);
    for (const u of air) this.drawAirUnit(g, u);
    for (const u of this.b.units) if (u.dropT > 0) this.drawParachute(g, u);
    this.drawProjectiles(g, true);
    this.drawSpells(g);
    this.fx.drawParticles(g, 1);
    this.fx.drawOverlays(g);
    this.drawFlags(g);
    // UI overlays in world space
    for (const u of this.b.units) this.drawUnitBar(g, u);
    for (const t of this.b.towers) this.drawTowerBar(g, t);
    for (const t of this.b.towers) if (t.kind === 'king' && (t.alive || this.presidents[t.team].ejected)) this.drawPresidentBubble(g, t);
    g.restore();
  }

  drawWater(g) {
    const y0 = SY(RIVER_TOP) + 2, y1 = SY(RIVER_BOTTOM) - 2;
    const t = this.t;
    g.save();
    g.beginPath(); g.rect(0, y0, VIEW_W, y1 - y0); g.clip();
    const tex = this.arena.water;
    const tw = tex.width / 2, th = tex.height / 2;
    g.globalAlpha = 0.35;
    const off1 = (t * 14) % tw;
    for (let x = -tw + off1; x < VIEW_W; x += tw) for (let y = y0 - ((t * 3) % th); y < y1; y += th) g.drawImage(tex, x, y, tw, th);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.12;
    const off2 = (t * -9) % tw;
    for (let x = -tw + off2 + tw; x < VIEW_W + tw; x += tw) g.drawImage(tex, x - tw, y0 - 20, tw, th);
    g.globalCompositeOperation = 'source-over';
    // sparkles / ripple lines
    g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) {
      const px = ((i * 97 + t * (18 + (i % 5) * 4)) % (VIEW_W + 40)) - 20;
      const py = y0 + 6 + ((i * 37) % (y1 - y0 - 12));
      const a = 0.22 + 0.18 * Math.sin(t * 3 + i);
      g.strokeStyle = `rgba(220,245,255,${a})`; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 6, py - 1.5, px + 12 + (i % 3) * 3, py); g.stroke();
    }
    g.restore();
  }

  drawBridges(g) {
    const br = this.arena.bridge;
    for (const b of BRIDGES) g.drawImage(br.img, SX(b) - br.w / 2, SY(RIVER_TOP) - 13, br.w, br.h);
  }

  drawTufts(g) {
    const frames = this.arena.tuft;
    for (const tf of this.arena.deco.tufts) {
      const f = frames[Math.floor((this.t * 3 + tf.p) % 8)];
      g.drawImage(f, tf.x - 8 * tf.s, tf.y - 15 * tf.s, 16 * tf.s, 16 * tf.s);
    }
  }

  drawFlags(g) {
    for (const f of this.arena.deco.flags) {
      const tc = TEAM_COLORS[f.team];
      const px = f.x, py = f.y;
      g.strokeStyle = '#2a2a26'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - f.h); g.stroke();
      ellipse(g, px, py - f.h, 2, 2); g.fillStyle = '#d9b25a'; g.fill();
      const W = 26, H = 16, seg = 8;
      const top = [], bot = [];
      for (let i = 0; i <= seg; i++) {
        const u = i / seg;
        const wave = Math.sin(this.t * 6 - u * 5 + px) * 3 * u;
        top.push([px + u * W, py - f.h + 2 + wave]);
        bot.push([px + u * W, py - f.h + 2 + H + wave * 1.1]);
      }
      g.beginPath(); g.moveTo(top[0][0], top[0][1]);
      for (const p of top) g.lineTo(p[0], p[1]);
      for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]);
      g.closePath();
      const gr = g.createLinearGradient(px, 0, px + W, 0);
      gr.addColorStop(0, tc.dark); gr.addColorStop(0.5, tc.main); gr.addColorStop(1, tc.dark);
      g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 0.8; g.stroke();
      // star emblem
      const mid = top[4], midb = bot[4];
      const cx = mid[0], cy = (mid[1] + midb[1]) / 2;
      g.fillStyle = '#f4ecd0'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 1.8 : 4.2; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.fill();
    }
  }

  drawDeployRings(g) {
    for (const r of this.deployRings) {
      const k = r.t / 0.8;
      g.strokeStyle = TEAM_COLORS[r.team].main; g.globalAlpha = 1 - k; g.lineWidth = 3 * (1 - k) + 1;
      ellipse(g, r.x, r.y, 10 + k * 34, (10 + k * 34) * DEPTH); g.stroke();
    }
    g.globalAlpha = 1;
  }

  drawShadow(g, x, y, rx, a = 0.32) {
    g.globalAlpha = a;
    g.drawImage(this.fx.tex.shadow, x - rx, y - rx * 0.5, rx * 2, rx);
    g.globalAlpha = 1;
  }

  drawTower(g, t) {
    const art = t.kind === 'king' ? this.towerArt.king[t.team] : this.towerArt.cannon[t.team];
    let x = SX(t.x), y = SY(t.y);
    const sh = this.towerShake.get(t.id);
    if (sh) { x += vrand(-1.5, 1.5); y += vrand(-1, 1); }
    if (!t.alive) { blit(g, art.rubble, x, y); return; }
    blit(g, art.body, x, y);
    const h = art.height;
    // damage overlay: cracks + soot proportional to damage
    const frac = t.hp / t.maxHp;
    if (frac < 0.66) this.drawCracks(g, x, y, h, t.kind === 'king' ? 64 : 44, 1 - frac, t.id);
    // gun
    const gy = t.kind === 'king' ? y - h - 18 : y - h;
    const ang = t.turretAngle;
    const recoil = (t.recoil || 0) * 5;
    g.save();
    g.translate(x, gy);
    g.scale(1, DEPTH + 0.1);
    g.rotate(ang);
    g.translate(-recoil, 0);
    const gun = art.gun;
    if (!t.active) g.globalAlpha = 0.95;
    g.drawImage(gun.img, -gun.ax, -gun.ay, gun.w, gun.h);
    if (t.hitFlash > 0) { g.globalAlpha = t.hitFlash / 0.12 * 0.6; g.drawImage(flashOf(gun.img), -gun.ax, -gun.ay, gun.w, gun.h); }
    g.restore();
    g.globalAlpha = 1;
    if (t.kind === 'king') {
      const pres = this.presidents[t.team];
      if (!pres.ejected) pres.draw(g, x, y - h + 8, 0.95);
      blit(g, art.front, x, y);
      // radar dish
      const rd = ASSETS.radar;
      g.save(); g.translate(x + 52, y - h - 26);
      g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 18); g.lineTo(0, 0); g.stroke();
      g.scale(Math.cos(this.t * 1.5), 1); g.drawImage(rd.img, -rd.ax, -rd.ay, rd.w, rd.h);
      g.restore();
      // antenna with blinking light
      g.strokeStyle = '#333'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 58, y - h - 18); g.lineTo(x - 58, y - h - 58); g.stroke();
      if (Math.sin(this.t * 4) > 0.6) { g.fillStyle = '#ff3b2f'; ellipse(g, x - 58, y - h - 58, 2.2, 2.2); g.fill(); g.globalCompositeOperation = 'lighter'; g.drawImage(this.fx.tex.glow, x - 66, y - h - 66, 16, 16); g.globalCompositeOperation = 'source-over'; }
      // alarm beacons when activated
      if (this.alarm[t.team] > 0 || (t.active && t.target)) {
        const on = Math.sin(this.t * 14) > 0;
        if (on) { g.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) g.drawImage(this.fx.tex.fire, x + s * 58 - 12, y - h + 22 - 12, 24, 24); g.globalCompositeOperation = 'source-over'; }
      }
    } else {
      blit(g, art.front, x, y);
    }
    if (t.hitFlash > 0) {
      g.globalAlpha = t.hitFlash / 0.12 * 0.25;
      g.drawImage(flashOf(art.body.img), x - art.body.ax, y - art.body.ay, art.body.w, art.body.h);
      g.globalAlpha = 1;
    }
    if (t.stun > 0) this.drawStun(g, x, y - h - 20);
  }

  drawCracks(g, x, y, h, w, dmg, seed) {
    g.save();
    g.strokeStyle = `rgba(20,18,14,${0.4 + dmg * 0.4})`; g.lineWidth = 1.2;
    let s = seed * 9301 + 49297;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const n = Math.floor(dmg * 10);
    for (let i = 0; i < n; i++) {
      let cx = x + (r() - 0.5) * w * 1.6, cy = y - r() * h * 0.9;
      g.beginPath(); g.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) { cx += (r() - 0.5) * 10; cy += r() * 8; g.lineTo(cx, cy); }
      g.stroke();
    }
    // soot
    g.fillStyle = `rgba(15,12,10,${dmg * 0.3})`;
    for (let i = 0; i < n; i++) { ellipse(g, x + (r() - 0.5) * w * 1.4, y - r() * h, 6 + r() * 8, 4 + r() * 5); g.fill(); }
    g.restore();
  }

  drawStun(g, x, y) {
    g.save();
    for (let i = 0; i < 3; i++) {
      const a = this.t * 5 + (i / 3) * Math.PI * 2;
      g.fillStyle = '#9fdcff';
      ellipse(g, x + Math.cos(a) * 10, y + Math.sin(a) * 4, 2.2, 2.2); g.fill();
    }
    g.restore();
  }

  drawGroundUnit(g, u) {
    const def = u.def;
    const x = SX(u.x), y = SY(u.y);
    if (u.dropT > 0) return;
    const deploying = u.deployT > 0;
    const pop = deploying ? Math.min(1, 0.55 + (1 - u.deployT) * 0.6) : 1;
    if (def.kind === 'infantry') {
      const sheet = ASSETS.infantry[def.sprite][u.team];
      this.drawShadow(g, x + 2, y + 3, 10 * sheet.scale * pop * INF_SCALE);
      let img;
      if (u.moving) img = sheet.walk[Math.floor(u.animT * 9 * def.speed) % 8];
      else if ((def.weapon === 'sniper' || def.weapon === 'rocket') && u.cd > def.hitSpeed * 0.45) img = sheet.reload;
      else img = sheet.idle;
      const a = screenAngle(u.facing);
      const recoil = u.recoil * (def.weapon === 'rocket' || def.weapon === 'sniper' ? 3 : 1.5);
      const breathe = u.moving ? 1 : 1 + Math.sin(u.animT * 2.4) * 0.02;
      const s = sheet.size * pop * breathe * INF_SCALE;
      g.save();
      g.translate(x - Math.cos(a) * recoil, y - Math.sin(a) * recoil - 4);
      g.rotate(a);
      if (deploying) g.globalAlpha = 0.6 + (1 - u.deployT) * 0.4;
      g.drawImage(img, -s / 2, -s / 2, s, s);
      if (u.hitFlash > 0) { g.globalAlpha = (u.hitFlash / 0.12) * 0.8; g.drawImage(flashOf(img), -s / 2, -s / 2, s, s); }
      if (u.stun > 0) { g.globalAlpha = 0.35; g.drawImage(flashOf(img), -s / 2, -s / 2, s, s); }
      g.restore();
      if (def.heal) { g.globalAlpha = 0.15 + Math.sin(this.t * 3) * 0.05; g.strokeStyle = '#7dff8a'; g.lineWidth = 1.5; ellipse(g, x, y, def.healRadius * TILE_W, def.healRadius * TILE_H); g.stroke(); g.globalAlpha = 1; }
    } else {
      const sheet = ASSETS.vehicles[def.sprite][u.team];
      const a = def.building ? 0 : screenAngle(u.facing);
      const box = sheet.box * pop;
      // shadow
      g.save(); g.translate(x + 4, y + 5); g.rotate(a); g.globalAlpha = 0.3; g.drawImage(sheet.shadow, -box / 2, -box / 2, box, box); g.restore();
      g.globalAlpha = deploying ? 0.7 + (1 - u.deployT) * 0.3 : 1;
      const frame = u.moving ? Math.floor(u.animT * 12 * def.speed) % 4 : 0;
      const img = sheet.hull[Math.min(frame, sheet.hull.length - 1)];
      g.save(); g.translate(x, y - 3); g.rotate(a);
      g.drawImage(img, -box / 2, -box / 2, box, box);
      if (u.hitFlash > 0) { g.globalAlpha = (u.hitFlash / 0.12) * 0.5; g.drawImage(flashOf(img), -box / 2, -box / 2, box, box); g.globalAlpha = 1; }
      g.restore();
      // turret + barrel
      const toff = sheet.turretOffset * pop;
      const tx = x + Math.cos(a) * toff, ty = y - 3 + Math.sin(a) * toff - (def.building ? 4 : 2);
      const ta = screenAngle(u.turretAngle);
      const recoil = u.recoil * (def.id === 'battle_tank' || def.id === 'artillery' ? 7 : 4);
      g.save(); g.translate(tx, ty); g.rotate(ta);
      const bw = sheet.barrelW * pop;
      g.drawImage(sheet.barrel, -bw / 2 - recoil, -8 * pop, bw, 16 * pop);
      const tb = sheet.turretBox * pop;
      g.drawImage(sheet.turret, -tb / 2, -tb / 2, tb, tb);
      if (u.hitFlash > 0) { g.globalAlpha = (u.hitFlash / 0.12) * 0.5; g.drawImage(flashOf(sheet.turret), -tb / 2, -tb / 2, tb, tb); }
      g.restore();
      g.globalAlpha = 1;
      if (u.stun > 0) this.drawStun(g, x, y - 26);
    }
    if (deploying) this.drawDeployClock(g, x, y + 14, 1 - u.deployT / 1.0, u.team);
    if (u.stun > 0 && def.kind === 'infantry') this.drawStun(g, x, y - 18);
  }

  drawDeployClock(g, x, y, k, team) {
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.45)'; ellipse(g, x, y, 7, 7); g.fill();
    g.fillStyle = TEAM_COLORS[team].main;
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, k))); g.closePath(); g.fill();
    g.restore();
  }

  drawAirShadow(g, u) {
    const def = u.def;
    const x = SX(u.x), y = SY(u.y);
    const alt = ALT[def.id] || 30;
    const a = screenAngle(u.facing);
    const sheet = def.id === 'attack_heli' ? ASSETS.heli[u.team] : def.id === 'fighter_jet' ? ASSETS.jet[u.team] : ASSETS.drone[u.team];
    g.save(); g.translate(x + alt * 0.3, y + 4); g.rotate(a); g.globalAlpha = 0.22;
    g.drawImage(sheet.shadow, -sheet.w / 2 * 0.9, -sheet.h / 2 * 0.9, sheet.w * 0.9, sheet.h * 0.9);
    g.restore();
  }

  drawAirUnit(g, u) {
    const def = u.def;
    const x = SX(u.x), y = SY(u.y);
    const alt = ALT[def.id] || 30;
    const bob = Math.sin(u.animT * 2.5) * 2;
    const a = screenAngle(u.facing);
    const deploying = u.deployT > 0;
    const sheet = def.id === 'attack_heli' ? ASSETS.heli[u.team] : def.id === 'fighter_jet' ? ASSETS.jet[u.team] : ASSETS.drone[u.team];
    g.save();
    g.translate(x, y - alt + bob);
    g.rotate(a + (def.id === 'attack_heli' && u.moving ? 0 : 0));
    if (deploying) g.globalAlpha = 0.7;
    if (def.id === 'fighter_jet') {
      g.globalCompositeOperation = 'lighter';
      const fl = 0.8 + Math.random() * 0.4;
      g.drawImage(this.fx.tex.fire, -48 * fl, -8, 22 * fl, 16);
      g.drawImage(this.fx.tex.glow, -52, -12, 26, 24);
      g.globalCompositeOperation = 'source-over';
    }
    g.drawImage(sheet.body, -sheet.w / 2, -sheet.h / 2, sheet.w, sheet.h);
    if (u.hitFlash > 0) { g.globalAlpha = (u.hitFlash / 0.12) * 0.6; g.drawImage(flashOf(sheet.body), -sheet.w / 2, -sheet.h / 2, sheet.w, sheet.h); g.globalAlpha = 1; }
    if (def.id === 'attack_heli') {
      // main rotor: motion blur disc + blades
      g.translate(2, 0);
      g.fillStyle = 'rgba(20,22,20,0.16)'; ellipse(g, 0, 0, 34, 34); g.fill();
      g.strokeStyle = 'rgba(40,40,40,0.25)'; g.lineWidth = 1; ellipse(g, 0, 0, 34, 34); g.stroke();
      for (let i = 0; i < 4; i++) {
        const ra = this.rotor + (i * Math.PI) / 2;
        g.strokeStyle = 'rgba(25,25,25,0.65)'; g.lineWidth = 2.6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ra) * 34, Math.sin(ra) * 34); g.stroke();
        g.strokeStyle = 'rgba(25,25,25,0.18)'; g.lineWidth = 6;
        g.beginPath(); g.arc(0, 0, 26, ra - 0.35, ra); g.stroke();
      }
      ellipse(g, 0, 0, 3, 3); g.fillStyle = '#222'; g.fill();
      // tail rotor
      g.translate(-43, 0);
      g.strokeStyle = 'rgba(30,30,30,0.6)'; g.lineWidth = 1.6;
      const tr = this.rotor * 1.7;
      g.beginPath(); g.moveTo(Math.cos(tr) * 6, Math.sin(tr) * 2); g.lineTo(-Math.cos(tr) * 6, -Math.sin(tr) * 2); g.stroke();
    } else if (def.id === 'drone') {
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        g.fillStyle = 'rgba(30,30,30,0.22)'; ellipse(g, sx * 9, sy * 9, 7, 7); g.fill();
        const ra = this.rotor * 1.3 + sx * sy;
        g.strokeStyle = 'rgba(20,20,20,0.6)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(sx * 9 + Math.cos(ra) * 7, sy * 9 + Math.sin(ra) * 7); g.lineTo(sx * 9 - Math.cos(ra) * 7, sy * 9 - Math.sin(ra) * 7); g.stroke();
      }
      // blinking nav light
      if (Math.sin(this.t * 8 + u.id) > 0.7) { g.fillStyle = TEAM_COLORS[u.team].light; ellipse(g, -5, 0, 1.6, 1.6); g.fill(); }
    }
    g.restore();
    g.globalAlpha = 1;
    if (u.stun > 0) this.drawStun(g, x, y - alt - 20);
  }

  drawFaller(g, f) {
    const sheet = f.u.def.id === 'attack_heli' ? ASSETS.heli[f.u.team] : ASSETS.jet[f.u.team];
    const k = f.t / 0.7;
    g.save();
    g.translate(f.x + k * 10, f.y - f.alt * (1 - k * k));
    g.rotate(f.a + f.spin * f.t);
    g.globalAlpha = 0.95;
    g.drawImage(sheet.body, -sheet.w / 2, -sheet.h / 2, sheet.w, sheet.h);
    g.globalAlpha = 0.5;
    g.drawImage(flashOf(sheet.body), -sheet.w / 2, -sheet.h / 2, sheet.w, sheet.h);
    g.restore();
    g.globalAlpha = 1;
    if (Math.random() < 0.6) this.fx.trailPuff(f.x + k * 10, f.y, f.alt * (1 - k * k), true);
  }

  drawParachute(g, u) {
    const x = SX(u.x), y = SY(u.y);
    const h = u.dropT * 70;
    const sway = Math.sin(this.t * 2 + u.id) * 4;
    const sheet = ASSETS.infantry[u.def.sprite][u.team];
    this.drawShadow(g, x, y + 2, 6 + 10 * (1 - u.dropT / 2), 0.25);
    g.save();
    g.translate(x + sway, y - h - 4);
    // canopy
    const tc = TEAM_COLORS[u.team];
    g.strokeStyle = 'rgba(30,30,30,0.6)'; g.lineWidth = 0.7;
    for (const s of [-1, -0.4, 0.4, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 16, -26); g.stroke(); }
    g.beginPath(); g.ellipse(0, -28, 18, 9, 0, Math.PI, 0); g.closePath();
    const gr = g.createLinearGradient(-18, -36, 18, -24); gr.addColorStop(0, '#d8d4c0'); gr.addColorStop(0.5, '#9aa07a'); gr.addColorStop(1, '#5c6248');
    g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = tc.main; g.beginPath(); g.ellipse(0, -28, 6, 9, 0, Math.PI, 0); g.closePath(); g.fill();
    g.rotate(-Math.PI / 2);
    const s = sheet.size * INF_SCALE;
    g.drawImage(sheet.idle, -s / 2, -s / 2, s, s);
    g.restore();
  }

  drawCorpse(g, c) {
    const frames = c.sheet.death;
    const f = c.t < 0.12 ? frames[0] : c.t < 0.25 ? frames[1] : frames[2];
    g.save();
    g.globalAlpha = c.t > 2.4 ? Math.max(0, 1 - (c.t - 2.4) / 0.8) : 1;
    g.translate(c.x, c.y - 3);
    g.rotate(c.a + Math.PI);
    const s = c.sheet.size * INF_SCALE;
    g.drawImage(f, -s / 2, -s / 2, s, s);
    g.restore();
    g.globalAlpha = 1;
  }

  drawWreck(g, w) {
    if (!w.img) return;
    g.save();
    g.globalAlpha = w.t > 4.5 ? Math.max(0, 1 - (w.t - 4.5) / 1.5) : 1;
    g.translate(w.x, w.y - 3); g.rotate(w.a);
    g.drawImage(w.img, -w.box / 2, -w.box / 2, w.box, w.box);
    g.restore();
    g.globalAlpha = 1;
  }

  drawProjectiles(g, air) {
    for (const p of this.b.projectiles) {
      const isAir = p.kind === 'mortar' || p.fromAir || p.layerFlying || (p.src && p.src.type === 'tower');
      if (isAir !== air) continue;
      const x = SX(p.x), y = SY(p.y);
      const sa = screenAngle(p.angle);
      if (p.kind === 'bullet') {
        const h = this.projHeight(p);
        const len = p.weapon === 'mg' || p.weapon === 'sentry' ? 12 : 9;
        g.globalCompositeOperation = 'lighter';
        g.strokeStyle = p.team === 0 ? 'rgba(255,240,170,0.95)' : 'rgba(255,210,150,0.95)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - Math.cos(sa) * len, y - h - Math.sin(sa) * len); g.stroke();
        g.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'shell') {
        const h = this.projHeight(p);
        g.globalCompositeOperation = 'lighter';
        g.drawImage(this.fx.tex.fire, x - 7, y - h - 7, 14, 14);
        g.strokeStyle = 'rgba(255,200,120,0.6)'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - Math.cos(sa) * 16, y - h - Math.sin(sa) * 16); g.stroke();
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = '#2a2a26'; ellipse(g, x, y - h, 2.4, 2.4); g.fill();
      } else if (p.kind === 'rocket') {
        const h = this.projHeight(p);
        g.save(); g.translate(x, y - h); g.rotate(sa);
        g.drawImage(ASSETS.rocket, -10, -5, 20, 10);
        g.globalCompositeOperation = 'lighter'; g.drawImage(this.fx.tex.fire, -18, -5, 12, 10);
        g.restore();
      } else if (p.kind === 'mortar') {
        const h = p.z * 22;
        this.drawShadow(g, x, y, 5, 0.3);
        g.fillStyle = '#2b2d28'; ellipse(g, x, y - h, 3.4, 3.4); g.fill();
        g.globalCompositeOperation = 'lighter'; g.drawImage(this.fx.tex.glow, x - 6, y - h - 6, 12, 12); g.globalCompositeOperation = 'source-over';
      }
    }
  }

  drawSpells(g) {
    for (const s of this.b.spells) {
      const x = SX(s.x), y = SY(s.y), r = s.card.spell.radius;
      // target marker
      const pulse = 0.5 + Math.sin(this.t * 12) * 0.25;
      const col = s.kind === 'emp' ? '120,200,255' : '255,80,60';
      g.strokeStyle = `rgba(${col},${pulse})`; g.lineWidth = 2;
      g.setLineDash([8, 6]); ellipse(g, x, y, r * TILE_W, r * TILE_H); g.stroke(); g.setLineDash([]);
      g.fillStyle = `rgba(${col},0.08)`; g.fill();
      if (s.kind === 'missile') {
        const m = this.missilePos(s);
        this.drawShadow(g, m.x, m.y + m.h, 8, 0.3);
        g.save(); g.translate(m.x, m.y);
        const ny = this.missilePos({ ...s, t: s.t + 0.02 });
        g.rotate(Math.atan2(ny.y - m.y, ny.x - m.x));
        g.drawImage(ASSETS.missile, -25, -12, 50, 24);
        g.globalCompositeOperation = 'lighter'; g.drawImage(this.fx.tex.fire, -40, -9, 22, 18);
        g.restore();
      }
    }
    for (const b of this.bombers) {
      const s = b.s;
      const k = b.t / 3;
      const dir = s.team === 0 ? -1 : 1;
      const x = SX(s.x) + (k - 0.45) * 900 * 0.05;
      const y = SY(s.y) + dir * (k - 0.42) * 1600;
      const bom = ASSETS.bomber;
      g.save(); g.translate(x + 60, y + 50); g.rotate(dir < 0 ? -Math.PI / 2 : Math.PI / 2); g.globalAlpha = 0.25;
      g.drawImage(bom.shadow, -50, -50, 100, 100); g.restore();
      g.save(); g.translate(x, y - 40); g.rotate(dir < 0 ? -Math.PI / 2 : Math.PI / 2);
      g.drawImage(bom.body, -50, -50, 100, 100); g.restore();
      g.globalAlpha = 1;
    }
    // falling bombs
    for (const s of this.b.spells) {
      if (s.kind !== 'airstrike') continue;
      for (let i = s.bombsDone; i < s.bombs.length; i++) {
        const bm = s.bombs[i];
        const dt = bm.at - s.t;
        if (dt > 0.6) continue;
        const h = dt / 0.6 * 120;
        const x = SX(bm.x), y = SY(bm.y);
        this.drawShadow(g, x, y, 5 + (1 - dt / 0.6) * 4, 0.3);
        g.save(); g.translate(x, y - h); g.rotate(Math.PI / 2 * (s.team === 0 ? -1 : 1) + Math.PI / 2);
        g.drawImage(ASSETS.bomb, -8, -4, 16, 8); g.restore();
      }
    }
  }

  drawUnitBar(g, u) {
    if (u.hp >= u.maxHp && !u.def.lifetime) return;
    if (u.dropT > 0) return;
    const x = SX(u.x), y = SY(u.y) - (ALT[u.def.id] || 0);
    const w = u.def.kind === 'infantry' ? 26 : u.def.kind === 'vehicle' ? 40 : u.def.id === 'drone' ? 18 : 34;
    const yy = y - (u.def.kind === 'infantry' ? 27 : u.def.kind === 'vehicle' ? 34 : 30);
    const frac = Math.max(0, u.hp / u.maxHp);
    g.fillStyle = 'rgba(0,0,0,0.65)'; roundRect(g, x - w / 2 - 1, yy - 1, w + 2, 6, 2); g.fill();
    const tc = TEAM_COLORS[u.team];
    g.fillStyle = tc.dark; roundRect(g, x - w / 2, yy, w, 4, 1.5); g.fill();
    g.fillStyle = tc.main; roundRect(g, x - w / 2, yy, w * frac, 4, 1.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x - w / 2 + 1, yy + 0.5, Math.max(0, w * frac - 2), 1.2);
  }

  drawTowerBar(g, t) {
    if (!t.alive) return;
    const x = SX(t.x), y = SY(t.y);
    const art = t.kind === 'king' ? this.towerArt.king[t.team] : this.towerArt.cannon[t.team];
    const w = t.kind === 'king' ? 92 : 70;
    const top = t.team === 1;
    const yy = top ? y - art.height - (t.kind === 'king' ? 60 : 44) : y + (t.kind === 'king' ? 52 : 40);
    const frac = Math.max(0, t.hp / t.maxHp);
    const tc = TEAM_COLORS[t.team];
    g.fillStyle = 'rgba(0,0,0,0.7)'; roundRect(g, x - w / 2 - 2, yy - 2, w + 4, 14, 4); g.fill();
    g.fillStyle = tc.dark; roundRect(g, x - w / 2, yy, w, 10, 3); g.fill();
    const gr = g.createLinearGradient(0, yy, 0, yy + 10); gr.addColorStop(0, tc.light); gr.addColorStop(0.5, tc.main); gr.addColorStop(1, tc.dark);
    g.fillStyle = gr; roundRect(g, x - w / 2, yy, Math.max(4, w * frac), 10, 3); g.fill();
    g.font = '11px Russo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(Math.ceil(t.hp), x, yy + 5.5);
    g.fillStyle = '#fff'; g.fillText(Math.ceil(t.hp), x, yy + 5.5);
    if (t.kind === 'king' && !t.active) {
      g.font = '12px Russo, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.8)';
      const zy = top ? yy - 12 : yy - 12;
      g.strokeText('zZ', x + w / 2 + 12, zy + Math.sin(this.t * 2) * 2); g.fillText('zZ', x + w / 2 + 12, zy + Math.sin(this.t * 2) * 2);
    }
  }

  drawPresidentBubble(g, t) {
    const pres = this.presidents[t.team];
    if (pres.ejected) {
      const art = this.towerArt.king[t.team];
      pres.draw(g, SX(t.x), SY(t.y) - art.height + 8, 0.95);
    }
  }
}

function blit(g, s, x, y) { g.drawImage(s.img, x - s.ax, y - s.ay, s.w, s.h); }
