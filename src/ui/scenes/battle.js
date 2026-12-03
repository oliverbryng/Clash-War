// Battle scene: runs the fixed-step simulation, the AI, the renderer and the battle HUD
// (cards, drag-and-drop deployment, elixir bar, timer, stars, banners).
import { VIEW_W, VIEW_H, ARENA_Y, ARENA_W, ARENA_H, TILE_W, TILE_H, SIM_DT, ELIXIR_MAX, TEAM_COLORS, FONT_TITLE, DEPTH, screenToWorldX, screenToWorldY } from '../../core/config.js';
import { Battle } from '../../game/battle.js';
import { AIPlayer, AI_DECKS } from '../../game/ai.js';
import { BattleRenderer, INF_SCALE } from '../../render/battleRenderer.js';
import { CARDS } from '../../data/cards.js';
import { UNITS } from '../../data/units.js';
import { DIFFICULTIES, arenaFor } from '../../data/arenas.js';
import { ASSETS, getArena } from '../../art/assets.js';
import { LEADERS } from '../../art/president.js';
import { getSave } from '../../core/save.js';
import { audio } from '../../core/audio.js';
import { formatTime, easeOutBack, easeOutCubic, clamp } from '../../core/math.js';
import { roundRect, ellipse } from '../../art/paint.js';
import { txt, panel, Button, hazard } from '../widgets.js';
import { game } from '../../main.js';

const HUD_Y = ARENA_Y + ARENA_H * TILE_H; // 1064
const CARD_W = 128, CARD_H = 160;
const CARD_Y = HUD_Y + 10;
const CARD_X0 = 100;
const CARD_GAP = (VIEW_W - CARD_X0 - 8 - CARD_W * 4) / 3;
const ELIXIR_Y = VIEW_H - 40;

export class BattleScene {
  constructor(opts = {}) {
    const save = getSave();
    this.save = save;
    this.diff = DIFFICULTIES[opts.difficulty ?? save.difficulty];
    const arena = arenaFor(save.trophies);
    this.arenaInfo = arena;
    getArena(arena.biome);
    const seed = (Date.now() & 0xffffff) | 1;
    const enemyDeck = AI_DECKS[seed % AI_DECKS.length];
    this.battle = new Battle({ playerDeck: save.deck, enemyDeck, seed, biome: arena.biome });
    this.ai = new AIPlayer(this.battle, 1, this.diff);
    // Spectator / test mode: the player's side is also driven by an AI.
    this.autoAi = opts.autoplay ? new AIPlayer(this.battle, 0, DIFFICULTIES[2]) : null;
    this.speed = opts.speed || 1;
    this.renderer = new BattleRenderer(this.battle, save.settings);
    this.acc = 0;
    this.t = 0;
    this.selected = -1;       // selected hand slot
    this.drag = null;         // { slot, x, y, startX, startY, moved }
    this.cardAnim = [0, 0, 0, 0].map(() => ({ lift: 0, appear: 1, shake: 0 }));
    this.lastHand = this.battle.players[0].hand.slice();
    this.banners = [];
    this.starPulse = [0, 0];
    this.lastCrowns = [0, 0];
    this.elixirShown = this.battle.players[0].elixir;
    this.message = null;
    this.paused = false;
    this.ended = false;
    this.endT = 0;
    this.countdownShown = -1;
    this.pauseBtn = new Button({ x: 8, y: 8, w: 48, h: 44, label: 'II', size: 20, color: 'steel', r: 10 });
    this.pauseButtons = [
      new Button({ x: VIEW_W / 2 - 140, y: 520, w: 280, h: 66, label: 'RESUME', color: 'green', size: 28 }),
      new Button({ x: VIEW_W / 2 - 140, y: 610, w: 280, h: 60, label: 'SETTINGS', color: 'steel', size: 24 }),
      new Button({ x: VIEW_W / 2 - 140, y: 694, w: 280, h: 60, label: 'SURRENDER', color: 'red', size: 24 }),
    ];
    this.enemyName = LEADERS[1].name;
  }

  enter() {
    audio.playMusic('battle');
    audio.play('horn', { vol: 0.6 });
  }
  exit() { audio.stopLoops(); }
  onBlur() { if (!this.ended) this.paused = true; }

  // ---------- input ----------
  slotRect(i) { return { x: CARD_X0 + i * (CARD_W + CARD_GAP), y: CARD_Y, w: CARD_W, h: CARD_H }; }
  slotAt(x, y) {
    for (let i = 0; i < 4; i++) { const r = this.slotRect(i); if (x >= r.x && x <= r.x + r.w && y >= r.y - 10 && y <= r.y + r.h) return i; }
    return -1;
  }
  inArena(x, y) { return y >= ARENA_Y && y < HUD_Y; }

  onDown(x, y) {
    if (this.paused) {
      for (const b of this.pauseButtons) if (b.contains(x, y)) b.pressed = true;
      return;
    }
    if (this.ended) return;
    if (this.pauseBtn.contains(x, y)) { this.pauseBtn.pressed = true; return; }
    const slot = this.slotAt(x, y);
    if (slot >= 0) {
      this.drag = { slot, x, y, startX: x, startY: y, moved: false };
      if (this.selected !== slot) audio.play('cardSelect', { vol: 0.7 });
      this.selected = slot;
      return;
    }
    if (this.inArena(x, y) && this.selected >= 0) this.tryDeploy(this.selected, x, y);
  }

  onMove(x, y) {
    if (this.drag) {
      this.drag.x = x; this.drag.y = y;
      if (Math.hypot(x - this.drag.startX, y - this.drag.startY) > 12) this.drag.moved = true;
    }
  }

  onUp(x, y) {
    if (this.paused) {
      const [resume, settings, surrender] = this.pauseButtons;
      for (const b of this.pauseButtons) b.pressed = false;
      if (resume.contains(x, y)) { audio.play('click'); this.paused = false; }
      else if (settings.contains(x, y)) { audio.play('click'); import('./settings.js').then(({ SettingsOverlay }) => { game.overlay = new SettingsOverlay(); }); }
      else if (surrender.contains(x, y)) { audio.play('click'); this.paused = false; this.battle.end(1, 'surrender'); }
      return;
    }
    if (this.pauseBtn.pressed) { this.pauseBtn.pressed = false; if (this.pauseBtn.contains(x, y)) { audio.play('click'); this.paused = true; } return; }
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.moved && this.inArena(x, y)) this.tryDeploy(d.slot, x, y);
    else if (d.moved) { /* dropped back on the cards: keep selection */ }
  }

  onKey(k) {
    if (k === 'Escape') { this.paused = !this.paused; return; }
    const n = parseInt(k, 10);
    if (n >= 1 && n <= 4) { this.selected = n - 1; audio.play('cardSelect', { vol: 0.7 }); }
  }

  deployPoint(slot, x, y) {
    const cardId = this.battle.players[0].hand[slot];
    const card = CARDS[cardId];
    let wx = screenToWorldX(x), wy = screenToWorldY(y);
    // snap to half tiles (tile grid) for precision
    wx = Math.round(wx * 2) / 2; wy = Math.round(wy * 2) / 2;
    if (card.type !== 'spell') { wx = Math.floor(wx) + 0.5; wy = Math.floor(wy) + 0.5; }
    wx = clamp(wx, 0.5, ARENA_W - 0.5); wy = clamp(wy, 0.5, ARENA_H - 0.5);
    return { wx, wy, cardId, card };
  }

  tryDeploy(slot, x, y) {
    const { wx, wy, cardId, card } = this.deployPoint(slot, x, y);
    const p = this.battle.players[0];
    if (p.elixir < card.cost) { this.flashMessage('Not enough elixir!'); this.cardAnim[slot].shake = 0.4; audio.play('error'); return; }
    const res = this.battle.issue({ team: 0, cardId, x: wx, y: wy });
    if (!res.ok) {
      this.flashMessage(res.reason === 'Invalid placement' ? 'Can\'t deploy there!' : res.reason);
      audio.play('error');
      return;
    }
    this.selected = -1;
    this.save.stats.unitsDeployed += card.group ? card.group.length : card.formation.length;
  }

  flashMessage(text) { this.message = { text, t: 0 }; }

  // ---------- update ----------
  update(dt) {
    this.t += dt;
    for (const b of this.pauseButtons) b.update(dt, game.mouse.x, game.mouse.y);
    this.pauseBtn.update(dt, game.mouse.x, game.mouse.y);
    if (this.paused || game.overlay) return;
    const b = this.battle;
    this.acc += dt * this.speed;
    let steps = 0;
    while (this.acc >= SIM_DT && steps < 8 * this.speed) {
      this.acc -= SIM_DT; steps++;
      this.ai.update(SIM_DT);
      if (this.autoAi) this.autoAi.update(SIM_DT);
      b.step();
      const events = b.drainEvents();
      this.renderer.handleEvents(events);
      for (const e of events) this.onEvent(e);
    }
    if (steps >= 8 * this.speed) this.acc = 0;
    this.renderer.update(dt);

    // HUD animation
    const p = b.players[0];
    this.elixirShown += (p.elixir - this.elixirShown) * Math.min(1, dt * 10);
    for (let i = 0; i < 4; i++) {
      const a = this.cardAnim[i];
      const lifted = this.selected === i ? 1 : 0;
      a.lift += (lifted - a.lift) * Math.min(1, dt * 14);
      a.appear = Math.min(1, a.appear + dt * 3.5);
      a.shake = Math.max(0, a.shake - dt);
      if (p.hand[i] !== this.lastHand[i]) { a.appear = 0; this.lastHand[i] = p.hand[i]; }
    }
    this.banners = this.banners.filter((bn) => (bn.t += dt) < bn.life);
    this.starPulse = this.starPulse.map((v) => Math.max(0, v - dt));
    if (this.message) { this.message.t += dt; if (this.message.t > 1.4) this.message = null; }
    // intro countdown beeps
    if (b.phase === 'intro') {
      const n = Math.ceil(b.introT - 0.6);
      if (n !== this.countdownShown && n >= 1 && n <= 3) { this.countdownShown = n; audio.play('beep'); }
    }
    // dynamic audio
    const helis = b.units.filter((u) => u.def.id === 'attack_heli' || u.def.id === 'drone').length;
    audio.setLoop('rotor', Math.min(0.35, helis * 0.1));
    audio.setIntensity(b.elixirMultiplier > 1 ? 1 : 0);

    if (this.ended) {
      this.endT += dt;
      if (this.endT > 3.6 && !this.leaving) {
        this.leaving = true;
        import('./results.js').then(({ ResultsScene }) => game.goto(() => new ResultsScene(this.summary())));
      }
    }
  }

  onEvent(e) {
    switch (e.type) {
      case 'phase':
        if (e.phase === 'regulation') { this.banner('FIGHT!', '#ffd76a', 1.2, 76); audio.play('horn', { vol: 0.7 }); }
        if (e.phase === 'overtime') { this.banner('OVERTIME', '#ff8a3d', 2.2, 60, 'Sudden death! First tower wins'); audio.play('alarm', { vol: 0.6 }); }
        break;
      case 'doubleElixir': this.banner('2X ELIXIR', '#e070ff', 2.2, 60, 'Elixir flows twice as fast!'); audio.play('horn', { vol: 0.5 }); break;
      case 'towerDestroyed':
        if (!e.chain) {
          const team = 1 - e.tower.team;
          this.starPulse[team] = 1.2;
          audio.play('star', { vol: 0.8, pitch: team === 0 ? 1 : 0.8 });
          if (team === 0) this.save.stats.towersDestroyed++;
        }
        break;
      case 'end':
        this.ended = true;
        this.endT = 0;
        audio.stopMusic();
        audio.stopLoops();
        const w = e.winner;
        this.banner(w === 0 ? 'VICTORY!' : w === 1 ? 'DEFEAT' : 'DRAW', w === 0 ? '#ffd76a' : w === 1 ? '#ff5a4a' : '#d0d0c0', 3.6, 86);
        audio.jingle(w === 0 ? 'victory' : w === 1 ? 'defeat' : 'draw');
        break;
    }
  }

  banner(text, color, life, size, sub = null) { this.banners.push({ text, color, life, size, sub, t: 0 }); }

  summary() {
    const b = this.battle;
    return {
      winner: b.result ? b.result.winner : -1, reason: b.result ? b.result.reason : 'draw',
      crowns: b.crowns.slice(), time: b.time, stats: b.players[0].stats, enemyStats: b.players[1].stats,
      difficulty: this.diff, leaked: b.players[0].leaked,
      towersLeft: [b.towersOf(0).filter((t) => t.alive).length, b.towersOf(1).filter((t) => t.alive).length],
    };
  }

  // ---------- drawing ----------
  draw(g) {
    this.renderer.draw(g);
    this.drawDeployPreview(g);
    this.drawTopHud(g);
    this.drawBottomHud(g);
    this.drawBanners(g);
    if (this.battle.phase === 'intro') this.drawIntro(g);
    if (this.message) {
      const a = Math.min(1, (1.4 - this.message.t) * 3);
      g.globalAlpha = a;
      panel(g, VIEW_W / 2 - 170, HUD_Y - 70, 340, 46, { r: 14, top: '#5a1a14', bottom: '#2a0a08', rivets: false });
      txt(g, this.message.text, VIEW_W / 2, HUD_Y - 47, 20, { color: '#ffe0d0' });
      g.globalAlpha = 1;
    }
    if (this.paused) this.drawPause(g);
  }

  drawIntro(g) {
    const b = this.battle;
    const k = 1 - b.introT / 2.6;
    g.fillStyle = `rgba(0,0,0,${0.45 * (1 - k)})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
    // versus banner
    const slide = easeOutCubic(Math.min(1, k * 3));
    panel(g, -20 + (1 - slide) * -400, 380, 420, 90, { r: 16, top: TEAM_COLORS[1].main, bottom: TEAM_COLORS[1].dark });
    txt(g, this.enemyName, 30 + (1 - slide) * -400, 412, 26, { align: 'left', font: FONT_TITLE });
    txt(g, `${this.diff.name.toUpperCase()} AI`, 30 + (1 - slide) * -400, 446, 16, { align: 'left', color: '#ffe0d0' });
    panel(g, VIEW_W - 400 + (1 - slide) * 400, 600, 420, 90, { r: 16, top: TEAM_COLORS[0].main, bottom: TEAM_COLORS[0].dark });
    txt(g, this.save.name.toUpperCase(), VIEW_W - 30 + (1 - slide) * 400, 632, 26, { align: 'right', font: FONT_TITLE });
    txt(g, `${this.save.trophies} TROPHIES`, VIEW_W - 30 + (1 - slide) * 400, 666, 16, { align: 'right', color: '#d8e8ff' });
    const n = Math.ceil(b.introT - 0.6);
    if (n >= 1 && n <= 3) {
      const f = (b.introT - 0.6) % 1;
      txt(g, String(n), VIEW_W / 2, 540, 120 * (0.8 + f * 0.4), { font: FONT_TITLE, color: '#ffd76a' });
    }
    txt(g, 'VS', VIEW_W / 2, 540 + (n >= 1 && n <= 3 ? 90 : 0), 40, { font: FONT_TITLE, color: '#fff' });
  }

  drawTopHud(g) {
    const b = this.battle;
    // top strip
    const gr = g.createLinearGradient(0, 0, 0, 70);
    gr.addColorStop(0, 'rgba(10,12,8,0.85)'); gr.addColorStop(1, 'rgba(10,12,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, 70);
    this.pauseBtn.draw(g, this.t);
    // opponent tag
    txt(g, this.enemyName, 66, 20, 17, { align: 'left', color: '#ffc8c0' });
    txt(g, `${this.diff.name} • ${this.arenaInfo.name}`, 66, 42, 13, { align: 'left', color: '#c9c2a8' });
    // timer
    const rem = b.phase === 'intro' ? 180 : b.remaining;
    const ot = b.phase === 'overtime';
    const dbl = b.elixirMultiplier > 1;
    panel(g, VIEW_W - 150, 6, 142, 56, { r: 10, top: ot ? '#6a2a10' : '#2c3122', bottom: ot ? '#3a1408' : '#14170f', rivets: false });
    txt(g, ot ? 'OVERTIME' : 'TIME LEFT', VIEW_W - 79, 20, 12, { color: ot ? '#ffb070' : '#b9c79a' });
    const urgent = rem <= 10 && b.phase !== 'intro';
    txt(g, formatTime(rem), VIEW_W - 79, 44, 26 * (urgent ? 1 + Math.abs(Math.sin(this.t * 6)) * 0.1 : 1), { font: FONT_TITLE, color: urgent ? '#ff6a4a' : '#fff' });
    if (dbl) {
      panel(g, VIEW_W - 150, 66, 142, 28, { r: 8, top: '#7a1aa3', bottom: '#3a0a50', rivets: false });
      txt(g, '2X ELIXIR', VIEW_W - 79, 80, 14, { color: '#ffd8ff' });
    }
    // stars (crowns) on the right side mid-screen
    const sx = VIEW_W - 30;
    for (const team of [1, 0]) {
      const y0 = team === 1 ? ARENA_Y + 330 : ARENA_Y + 560;
      panel(g, sx - 24, y0 - 8, 48, 120, { r: 12, top: team === 0 ? '#1f3f78' : '#781f18', bottom: team === 0 ? '#0e1f3c' : '#3c0e0a', rivets: false, alpha: 0.85 });
      for (let i = 0; i < 3; i++) {
        const has = b.crowns[team] > i;
        const pulse = has && i === b.crowns[team] - 1 ? this.starPulse[team] : 0;
        const s = 32 * (1 + pulse * 0.6);
        g.drawImage(has ? ASSETS.icons.star : ASSETS.icons.starEmpty, sx - s / 2, y0 + 20 + i * 34 - s / 2, s, s);
      }
    }
  }

  drawBottomHud(g) {
    const b = this.battle;
    const p = b.players[0];
    // panel
    const gr = g.createLinearGradient(0, HUD_Y, 0, VIEW_H);
    gr.addColorStop(0, '#2e3424'); gr.addColorStop(0.08, '#22271a'); gr.addColorStop(1, '#0f120b');
    g.fillStyle = gr; g.fillRect(0, HUD_Y, VIEW_W, VIEW_H - HUD_Y);
    hazard(g, 0, HUD_Y - 3, VIEW_W, 6, 0.85);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, HUD_Y + 3, VIEW_W, 3);
    // next card
    txt(g, 'NEXT', 50, HUD_Y + 30, 14, { color: '#b9c79a' });
    const nextId = p.next;
    if (nextId) {
      const img = ASSETS.cards[nextId];
      g.globalAlpha = 0.9;
      g.drawImage(img, 14, HUD_Y + 44, 72, 90);
      g.globalAlpha = 1;
    }
    // hand
    for (let i = 0; i < 4; i++) this.drawHandCard(g, i, p);
    // elixir bar
    this.drawElixir(g, p);
  }

  drawHandCard(g, i, p) {
    const id = p.hand[i];
    const card = CARDS[id];
    const r = this.slotRect(i);
    const a = this.cardAnim[i];
    const afford = p.elixir >= card.cost;
    const dragging = this.drag && this.drag.slot === i && this.drag.moved && this.inArena(this.drag.x, this.drag.y);
    let x = r.x, y = r.y - a.lift * 14;
    if (a.shake > 0) x += Math.sin(a.shake * 60) * 5 * a.shake;
    const appear = easeOutBack(a.appear);
    g.save();
    g.translate(x + r.w / 2, y + r.h / 2);
    g.scale(appear, appear);
    if (dragging) g.globalAlpha = 0.35;
    // selection glow
    if (a.lift > 0.05) {
      g.shadowColor = `rgba(255,220,120,${a.lift})`; g.shadowBlur = 22;
      roundRect(g, -r.w / 2, -r.h / 2, r.w, r.h, 12); g.fillStyle = '#ffd76a'; g.fill();
      g.shadowBlur = 0;
    }
    g.drawImage(ASSETS.cards[id], -r.w / 2, -r.h / 2, r.w, r.h);
    if (!afford) {
      // greyed out with an elixir-progress fill
      roundRect(g, -r.w / 2, -r.h / 2, r.w, r.h, 11); g.fillStyle = 'rgba(10,10,14,0.6)'; g.fill();
      const prog = Math.min(1, p.elixir / card.cost);
      g.save(); roundRect(g, -r.w / 2, -r.h / 2, r.w, r.h, 11); g.clip();
      g.fillStyle = 'rgba(214,60,255,0.18)'; g.fillRect(-r.w / 2, r.h / 2 - r.h * prog, r.w, r.h * prog);
      g.restore();
    }
    if (a.lift > 0.05) { roundRect(g, -r.w / 2, -r.h / 2, r.w, r.h, 12); g.strokeStyle = `rgba(255,230,140,${a.lift})`; g.lineWidth = 3; g.stroke(); }
    g.restore();
    g.globalAlpha = 1;
    // keyboard hint
    txt(g, String(i + 1), x + r.w - 10, r.y + r.h - 8, 11, { color: 'rgba(255,255,255,0.35)', stroke: null, shadow: false });
  }

  drawElixir(g, p) {
    const x = CARD_X0, w = VIEW_W - CARD_X0 - 10, y = ELIXIR_Y, h = 28;
    roundRect(g, x, y, w, h, 10); g.fillStyle = '#0a0b10'; g.fill(); g.strokeStyle = '#3a2a4a'; g.lineWidth = 2; g.stroke();
    const seg = w / ELIXIR_MAX;
    const e = this.elixirShown;
    const full = Math.floor(e);
    g.save(); roundRect(g, x + 2, y + 2, w - 4, h - 4, 8); g.clip();
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#ff9cff'); gr.addColorStop(0.45, '#d63cff'); gr.addColorStop(1, '#6a0f9a');
    g.fillStyle = gr; g.fillRect(x + 2, y + 2, (w - 4) * (full / ELIXIR_MAX), h - 4);
    g.globalAlpha = 0.55; g.fillRect(x + 2, y + 2, (w - 4) * (e / ELIXIR_MAX), h - 4); g.globalAlpha = 1;
    // shimmering highlight
    const sh = ((this.t * 160) % (w + 200)) - 100;
    const hg = g.createLinearGradient(x + sh - 60, 0, x + sh + 60, 0);
    hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.5, 'rgba(255,255,255,0.25)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hg; g.fillRect(x + 2, y + 2, (w - 4) * (e / ELIXIR_MAX), h - 4);
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2;
    for (let i = 1; i < ELIXIR_MAX; i++) { g.beginPath(); g.moveTo(x + seg * i, y + 3); g.lineTo(x + seg * i, y + h - 3); g.stroke(); }
    // selected card cost preview
    if (this.selected >= 0) {
      const c = CARDS[p.hand[this.selected]].cost;
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
      roundRect(g, x + 2, y + 2, seg * c - 2, h - 4, 6); g.stroke();
    }
    // badge
    g.drawImage(ASSETS.icons.elixir, x - 52, y - 16, 56, 56);
    txt(g, String(full), x - 24, y + 14, 24, { font: FONT_TITLE, color: '#fff' });
    if (this.battle.elixirMultiplier > 1) txt(g, 'x2', x + w - 18, y + 14, 15, { color: '#ffe0ff' });
  }

  drawDeployPreview(g) {
    const b = this.battle;
    let slot = -1, px = 0, py = 0;
    if (this.drag && this.drag.moved && this.inArena(this.drag.x, this.drag.y)) { slot = this.drag.slot; px = this.drag.x; py = this.drag.y; }
    else if (this.selected >= 0 && !this.drag && this.inArena(game.mouse.x, game.mouse.y)) { slot = this.selected; px = game.mouse.x; py = game.mouse.y; }
    if (this.selected >= 0 || slot >= 0) this.drawForbidden(g, CARDS[b.players[0].hand[slot >= 0 ? slot : this.selected]]);
    if (slot < 0) return;
    const { wx, wy, card, cardId } = this.deployPoint(slot, px, py);
    const ok = b.canDeploy(0, cardId, wx, wy);
    const sx = wx * TILE_W, sy = ARENA_Y + wy * TILE_H;
    if (card.type === 'spell') {
      const r = card.spell.radius;
      g.fillStyle = ok ? 'rgba(255,255,255,0.15)' : 'rgba(255,60,40,0.2)';
      ellipse(g, sx, sy, r * TILE_W, r * TILE_H); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2; g.setLineDash([10, 6]); g.stroke(); g.setLineDash([]);
      g.drawImage(ASSETS.icons.sword, sx - 16, sy - 16, 32, 32);
    } else {
      const flip = 1;
      const pts = card.group ? card.group.map(([u, ox, oy]) => [u, ox, oy]) : card.formation.map(([ox, oy]) => [card.unit, ox, oy]);
      // range ring for the main unit
      const u = UNITS[card.unit];
      if (u.range && card.type !== 'spell') {
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5; g.setLineDash([6, 6]);
        ellipse(g, sx, sy, (u.range + u.radius) * TILE_W, (u.range + u.radius) * TILE_H); g.stroke(); g.setLineDash([]);
      }
      g.globalAlpha = ok ? 0.75 : 0.4;
      for (const [uid, ox, oy] of pts) this.drawGhost(g, UNITS[uid], (wx + ox) * TILE_W, ARENA_Y + (wy + oy * flip) * TILE_H);
      g.globalAlpha = 1;
      g.fillStyle = ok ? 'rgba(255,255,255,0.2)' : 'rgba(255,40,30,0.35)';
      g.fillRect(Math.floor(wx) * TILE_W, ARENA_Y + Math.floor(wy) * TILE_H, TILE_W, TILE_H);
    }
    txt(g, card.name, sx, sy - 44, 15, { color: ok ? '#fff' : '#ff9a8a' });
  }

  drawGhost(g, u, x, y) {
    const team = 0;
    g.save();
    g.translate(x, y - (u.flying ? 30 : 4));
    g.rotate(-Math.PI / 2);
    if (u.kind === 'infantry') { const s = ASSETS.infantry[u.sprite][team]; const z = s.size * INF_SCALE; g.drawImage(s.idle, -z / 2, -z / 2, z, z); }
    else if (u.kind === 'vehicle' || u.kind === 'building') { const s = ASSETS.vehicles[u.sprite][team]; g.drawImage(s.hull[0], -s.box / 2, -s.box / 2, s.box, s.box); g.translate(s.turretOffset, 0); g.drawImage(s.barrel, -s.barrelW / 2, -8, s.barrelW, 16); g.drawImage(s.turret, -s.turretBox / 2, -s.turretBox / 2, s.turretBox, s.turretBox); }
    else { const s = u.id === 'attack_heli' ? ASSETS.heli[team] : u.id === 'fighter_jet' ? ASSETS.jet[team] : ASSETS.drone[team]; g.drawImage(s.body, -s.w / 2, -s.h / 2, s.w, s.h); }
    g.restore();
  }

  drawForbidden(g, card) {
    if (!card || card.type === 'spell' || card.anywhere) return;
    const zones = this.battle.deployZones(0);
    g.save();
    // darken everything, then cut out allowed zones
    g.beginPath();
    g.rect(0, ARENA_Y, VIEW_W, ARENA_H * TILE_H);
    for (const z of zones) g.rect(z.x1 * TILE_W, ARENA_Y + z.y0 * TILE_H, (z.x0 - z.x1) * TILE_W, (z.y1 - z.y0) * TILE_H);
    g.fillStyle = 'rgba(200,30,20,0.16)';
    g.fill('evenodd');
    g.restore();
    // border line of allowed zone
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; g.setLineDash([12, 8]);
    for (const z of zones) { g.strokeRect(z.x0 * TILE_W + 1, ARENA_Y + z.y0 * TILE_H, (z.x1 - z.x0) * TILE_W - 2, (z.y1 - z.y0) * TILE_H); }
    g.setLineDash([]);
  }

  drawBanners(g) {
    for (const bn of this.banners) {
      const k = bn.t / bn.life;
      const inK = Math.min(1, bn.t * 4);
      const out = k > 0.8 ? (k - 0.8) / 0.2 : 0;
      const s = easeOutBack(inK) * (1 - out * 0.3);
      const y = 470;
      g.save();
      g.globalAlpha = 1 - out;
      g.translate(VIEW_W / 2, y);
      g.scale(s, s);
      const w = 560, h = bn.sub ? 130 : 110;
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2 - 30, h / 2); g.lineTo(-w / 2 + 30, h / 2); g.closePath(); g.fill();
      hazard(g, -w / 2 + 20, -h / 2 - 6, w - 40, 6, 0.9);
      hazard(g, -w / 2 + 40, h / 2, w - 80, 6, 0.9);
      txt(g, bn.text, 0, bn.sub ? -14 : 2, bn.size, { font: FONT_TITLE, color: bn.color, sw: 8 });
      if (bn.sub) txt(g, bn.sub, 0, 40, 18, { color: '#f4ecd0' });
      g.restore();
    }
    g.globalAlpha = 1;
  }

  drawPause(g) {
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(g, VIEW_W / 2 - 180, 400, 360, 380, { r: 18 });
    txt(g, 'PAUSED', VIEW_W / 2, 460, 44, { font: FONT_TITLE, color: '#ffd76a' });
    for (const b of this.pauseButtons) b.draw(g, this.t);
  }
}
