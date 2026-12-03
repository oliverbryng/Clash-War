// Main menu: animated battlefield panorama, logo, profile, currencies, arena info and navigation.
import { VIEW_W, VIEW_H, FONT_TITLE, TEAM_COLORS } from '../../core/config.js';
import { ASSETS } from '../../art/assets.js';
import { getSave, save, xpForLevel } from '../../core/save.js';
import { ARENAS, arenaFor, DIFFICULTIES } from '../../data/arenas.js';
import { audio } from '../../core/audio.js';
import { President } from '../../art/president.js';
import { makeCanvas, ART_SCALE, roundRect, ellipse, artRng } from '../../art/paint.js';
import { txt, panel, Button, currencyPill } from '../widgets.js';
import { game } from '../../main.js';
import { vrand } from '../../core/rng.js';
import { CARDS } from '../../data/cards.js';

const RADIO = [
  'Enemy armor spotted near the river crossing',
  'Rocket Troopers deal heavy damage to tanks',
  'Ground forces must cross at the bridges - aircraft fly straight over',
  'Damaging the HQ wakes the President and his heavy gun',
  'Destroy a cannon tower to deploy deeper into enemy territory',
  'Double elixir in the final minute - make it count',
  'Sentry Turrets lure tanks away from your towers',
  'Supply drops arrive at the depot every 4 hours',
];

let bgCache = null;
function buildBackdrop() {
  if (bgCache) return bgCache;
  const W = VIEW_W, H = VIEW_H;
  // sky
  const sky = makeCanvas(W * ART_SCALE, H * ART_SCALE); const g = sky.g; g.scale(ART_SCALE, ART_SCALE);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#0e1218'); gr.addColorStop(0.35, '#2b2a2a'); gr.addColorStop(0.55, '#7a4a28'); gr.addColorStop(0.68, '#c97a32'); gr.addColorStop(0.75, '#5a3a22'); gr.addColorStop(1, '#14120c');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // sun glow
  const sg = g.createRadialGradient(W * 0.62, H * 0.66, 10, W * 0.62, H * 0.66, 420);
  sg.addColorStop(0, 'rgba(255,200,120,0.85)'); sg.addColorStop(0.2, 'rgba(255,150,60,0.35)'); sg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = sg; g.fillRect(0, 0, W, H);
  // stars
  const rnd = artRng(7);
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,240,${rnd() * 0.6})`; g.fillRect(rnd() * W, rnd() * H * 0.35, 1.2, 1.2); }
  // far mountains
  const ridge = (y, amp, col, seed) => {
    const r = artRng(seed);
    g.beginPath(); g.moveTo(0, H);
    let yy = y;
    for (let x = 0; x <= W; x += 12) { yy += (r() - 0.5) * amp; yy = Math.max(y - amp * 2, Math.min(y + amp, yy)); g.lineTo(x, yy); }
    g.lineTo(W, H); g.closePath(); g.fillStyle = col; g.fill();
  };
  ridge(H * 0.62, 18, '#3a2a22', 11);
  ridge(H * 0.68, 14, '#251c16', 12);
  // ground
  const gg = g.createLinearGradient(0, H * 0.72, 0, H);
  gg.addColorStop(0, '#1a1610'); gg.addColorStop(1, '#0a0906');
  g.fillStyle = gg; g.fillRect(0, H * 0.72, W, H * 0.28);
  // ruined skyline silhouettes
  const r2 = artRng(21);
  for (let x = 0; x < W; x += 30 + r2() * 30) {
    const h = 20 + r2() * 70, w = 20 + r2() * 30;
    g.fillStyle = '#16120d';
    g.fillRect(x, H * 0.72 - h, w, h);
    for (let k = 0; k < 4; k++) if (r2() < 0.4) { g.fillStyle = 'rgba(255,170,80,0.5)'; g.fillRect(x + 4 + r2() * (w - 8), H * 0.72 - h + 6 + r2() * (h - 12), 3, 3); g.fillStyle = '#16120d'; }
  }
  bgCache = { sky: sky.c };
  return bgCache;
}

// silhouette helpers
function tankSil(g, x, y, s, dir) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  g.fillStyle = '#0c0b08';
  roundRect(g, -40, -10, 80, 16, 6); g.fill();
  g.beginPath(); g.moveTo(-34, -10); g.lineTo(-28, -20); g.lineTo(30, -20); g.lineTo(38, -10); g.fill();
  roundRect(g, -16, -32, 34, 14, 5); g.fill();
  g.fillRect(16, -28, 46, 4);
  for (let i = 0; i < 6; i++) { ellipse(g, -32 + i * 13, 2, 6, 6); g.fill(); }
  g.restore();
}
function heliSil(g, x, y, s, dir, rot) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  g.fillStyle = '#0c0b08';
  g.beginPath(); g.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(-56, -3, 34, 5); g.fillRect(-60, -12, 6, 14);
  g.fillRect(-2, -14, 4, 6);
  g.strokeStyle = 'rgba(12,11,8,0.7)'; g.lineWidth = 2;
  const w = Math.cos(rot) * 50;
  g.beginPath(); g.moveTo(-w, -14); g.lineTo(w, -14); g.stroke();
  g.fillStyle = Math.sin(rot * 0.3) > 0.5 ? '#ff3b2f' : '#300';
  g.beginPath(); g.arc(-58, -10, 2, 0, Math.PI * 2); g.fill();
  g.restore();
}

export class MenuScene {
  constructor() {
    this.t = 0;
    this.save = getSave();
    this.bg = buildBackdrop();
    this.pres = new President(0);
    this.pres.set('salute', 1.6);
    this.embers = [];
    for (let i = 0; i < 50; i++) this.embers.push({ x: vrand(0, VIEW_W), y: vrand(0, VIEW_H), v: vrand(15, 45), s: vrand(1, 2.6), p: vrand(0, 6) });
    this.tanks = [{ x: -100, y: 940, s: 0.9, v: 22, dir: 1 }, { x: 900, y: 960, s: 1.1, v: -16, dir: -1 }];
    this.helis = [{ x: -150, y: 520, s: 0.8, v: 60, dir: 1 }, { x: 900, y: 420, s: 0.6, v: -45, dir: -1 }];
    this.flashes = [];
    const cx = VIEW_W / 2;
    this.btnPlay = new Button({ x: cx - 150, y: 820, w: 300, h: 96, label: 'BATTLE', color: 'gold', size: 44, pulse: true, icon: 'sword' });
    this.btnDiffL = new Button({ x: cx - 150, y: 934, w: 52, h: 46, label: '<', color: 'steel', size: 24, r: 10 });
    this.btnDiffR = new Button({ x: cx + 98, y: 934, w: 52, h: 46, label: '>', color: 'steel', size: 24, r: 10 });
    const navY = VIEW_H - 112, nw = 166;
    this.btnDeck = new Button({ x: 10, y: navY, w: nw, h: 92, label: 'DECK', color: 'olive', size: 24, sub: 'Battle deck' });
    this.btnColl = new Button({ x: 10 + (nw + 10), y: navY, w: nw, h: 92, label: 'CARDS', color: 'olive', size: 24, sub: 'Collection' });
    this.btnShop = new Button({ x: 10 + (nw + 10) * 2, y: navY, w: nw, h: 92, label: 'SHOP', color: 'blue', size: 24, sub: 'Supplies' });
    this.btnSet = new Button({ x: 10 + (nw + 10) * 3, y: navY, w: nw, h: 92, label: 'SETUP', color: 'steel', size: 24, sub: 'Settings' });
    this.buttons = [this.btnPlay, this.btnDiffL, this.btnDiffR, this.btnDeck, this.btnColl, this.btnShop, this.btnSet];
  }

  enter() { audio.playMusic('menu'); }

  onDown(x, y) { for (const b of this.buttons) if (b.contains(x, y)) b.pressed = true; if (Math.hypot(x - 120, y - 690) < 90) { this.pres.set(['cheer', 'angry', 'salute', 'alert'][Math.floor(Math.random() * 4)], 1.5, 'idle'); audio.play('radio', { vol: 0.4 }); } }
  onUp(x, y) {
    for (const b of this.buttons) {
      const hit = b.pressed && b.contains(x, y);
      b.pressed = false;
      if (!hit) continue;
      audio.play(b.sound);
      if (b === this.btnPlay) import('./battle.js').then(({ BattleScene }) => game.goto(() => new BattleScene()));
      if (b === this.btnDiffL) { this.save.difficulty = (this.save.difficulty + DIFFICULTIES.length - 1) % DIFFICULTIES.length; save(); }
      if (b === this.btnDiffR) { this.save.difficulty = (this.save.difficulty + 1) % DIFFICULTIES.length; save(); }
      if (b === this.btnDeck) import('./deck.js').then(({ DeckScene }) => game.goto(() => new DeckScene('deck')));
      if (b === this.btnColl) import('./deck.js').then(({ DeckScene }) => game.goto(() => new DeckScene('collection')));
      if (b === this.btnShop) import('./shop.js').then(({ ShopScene }) => game.goto(() => new ShopScene()));
      if (b === this.btnSet) import('./settings.js').then(({ SettingsOverlay }) => { game.overlay = new SettingsOverlay(); });
    }
  }
  onKey(k) { if (k === 'Enter' || k === ' ') import('./battle.js').then(({ BattleScene }) => game.goto(() => new BattleScene())); }

  update(dt) {
    this.t += dt;
    for (const b of this.buttons) b.update(dt, game.mouse.x, game.mouse.y);
    for (const e of this.embers) { e.y -= e.v * dt; e.x += Math.sin(this.t + e.p) * 10 * dt; if (e.y < -10) { e.y = VIEW_H + 10; e.x = vrand(0, VIEW_W); } }
    for (const tk of this.tanks) { tk.x += tk.v * dt; if (tk.x > VIEW_W + 150) tk.x = -150; if (tk.x < -150) tk.x = VIEW_W + 150; }
    for (const h of this.helis) { h.x += h.v * dt; if (h.x > VIEW_W + 200) h.x = -200; if (h.x < -200) h.x = VIEW_W + 200; }
    if (Math.random() < dt * 0.5) this.flashes.push({ x: vrand(0, VIEW_W), y: vrand(800, 880), t: 0 });
    this.flashes = this.flashes.filter((f) => (f.t += dt) < 1.2);
    this.pres.update(dt, null);
  }

  draw(g) {
    const s = this.save;
    g.drawImage(this.bg.sky, 0, 0, VIEW_W, VIEW_H);
    // distant artillery flashes
    for (const f of this.flashes) {
      const a = Math.max(0, 1 - f.t * 2);
      const gr = g.createRadialGradient(f.x, f.y, 1, f.x, f.y, 120);
      gr.addColorStop(0, `rgba(255,200,120,${a * 0.6})`); gr.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gr; g.fillRect(f.x - 120, f.y - 120, 240, 240);
    }
    // searchlights
    for (let i = 0; i < 2; i++) {
      const a = -Math.PI / 2 + Math.sin(this.t * 0.4 + i * 2) * 0.6;
      const x0 = i ? VIEW_W * 0.85 : VIEW_W * 0.15, y0 = 900;
      const gr = g.createLinearGradient(x0, y0, x0 + Math.cos(a) * 900, y0 + Math.sin(a) * 900);
      gr.addColorStop(0, 'rgba(255,250,220,0.22)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x0, y0);
      g.lineTo(x0 + Math.cos(a - 0.06) * 900, y0 + Math.sin(a - 0.06) * 900);
      g.lineTo(x0 + Math.cos(a + 0.06) * 900, y0 + Math.sin(a + 0.06) * 900); g.closePath(); g.fill();
    }
    for (const h of this.helis) heliSil(g, h.x, h.y, h.s, h.dir, this.t * 30);
    for (const tk of this.tanks) tankSil(g, tk.x, tk.y, tk.s, tk.dir);
    // smoke columns
    for (let i = 0; i < 3; i++) {
      const bx = [110, 420, 640][i];
      for (let k = 0; k < 8; k++) {
        const p = (this.t * 0.15 + k / 8 + i * 0.3) % 1;
        g.globalAlpha = (1 - p) * 0.25;
        g.drawImage(ASSETS.icons ? smokeTex() : null, bx + p * 60 - 20 - p * 40, 880 - p * 420 - 20 - p * 40, 40 + p * 80, 40 + p * 80);
      }
    }
    g.globalAlpha = 1;
    for (const e of this.embers) { g.fillStyle = `rgba(255,${150 + Math.sin(e.p + this.t * 3) * 60},60,${0.5 + Math.sin(this.t * 4 + e.p) * 0.3})`; g.fillRect(e.x, e.y, e.s, e.s); }
    // foreground sandbags
    for (let i = 0; i < 16; i++) { const x = i * 48 - 10, y = 1000 + (i % 2) * 6; ellipse(g, x, y, 30, 14); g.fillStyle = '#2a2316'; g.fill(); ellipse(g, x - 4, y - 4, 24, 8); g.fillStyle = '#3a3020'; g.fill(); }
    g.fillStyle = '#0d0b08'; g.fillRect(0, 1010, VIEW_W, VIEW_H - 1010);

    // ---- profile bar ----
    panel(g, 10, 12, 300, 76, { r: 14 });
    const lvlx = 50, lvly = 50;
    ellipse(g, lvlx, lvly, 26, 26); g.fillStyle = '#1f4fa8'; g.fill(); g.strokeStyle = '#d9b25a'; g.lineWidth = 3; g.stroke();
    txt(g, String(s.level), lvlx, lvly + 1, 22, { font: FONT_TITLE });
    txt(g, s.name, 86, 34, 19, { align: 'left' });
    const xpw = 200, xpf = s.xp / xpForLevel(s.level);
    roundRect(g, 86, 52, xpw, 14, 7); g.fillStyle = '#0a0c08'; g.fill();
    roundRect(g, 88, 54, Math.max(8, (xpw - 4) * xpf), 10, 5); g.fillStyle = '#5aa8ff'; g.fill();
    txt(g, `${s.xp}/${xpForLevel(s.level)} XP`, 86 + xpw / 2, 59, 10, { color: '#e0f0ff' });
    currencyPill(g, 340, 18, 160, 'gold', s.gold);
    currencyPill(g, 532, 18, 140, 'gem', s.gems, '#b8ffcf');

    // ---- logo ----
    const L = ASSETS.logo;
    const lw = 520 + Math.sin(this.t * 1.5) * 6, lh = lw * L.h / L.w;
    g.drawImage(L.img, VIEW_W / 2 - lw / 2, 112 + Math.sin(this.t * 1.2) * 3, lw, lh);

    // ---- arena card ----
    const arena = arenaFor(s.trophies);
    const idx = ARENAS.indexOf(arena);
    const next = ARENAS[idx + 1];
    panel(g, 150, 380, 420, 150, { r: 16, top: '#2f3a22', bottom: '#151a0f' });
    txt(g, `ARENA ${idx + 1}`, VIEW_W / 2, 408, 15, { color: '#b9c79a' });
    txt(g, arena.name.toUpperCase(), VIEW_W / 2, 440, 32, { font: FONT_TITLE, color: '#ffd76a' });
    g.drawImage(ASSETS.icons.trophy, 200, 462, 40, 40);
    txt(g, String(s.trophies), 248, 483, 26, { align: 'left', font: FONT_TITLE });
    if (next) {
      const span = next.trophies - arena.trophies, f = Math.min(1, (s.trophies - arena.trophies) / span);
      roundRect(g, 340, 474, 200, 18, 9); g.fillStyle = '#0a0c08'; g.fill();
      roundRect(g, 342, 476, Math.max(10, 196 * f), 14, 7); g.fillStyle = '#d9b25a'; g.fill();
      txt(g, `Next: ${next.name} (${next.trophies})`, 440, 510, 12, { color: '#c9c2a8' });
    } else txt(g, 'MAX ARENA', 440, 484, 16, { color: '#ffd76a' });

    // ---- president mascot ----
    g.save();
    panel(g, 18, 560, 200, 230, { r: 16, top: 'rgba(40,48,30,0.85)', bottom: 'rgba(15,18,10,0.85)' });
    // podium
    roundRect(g, 58, 720, 120, 50, 6); g.fillStyle = '#3a2a1a'; g.fill(); g.strokeStyle = '#120a04'; g.lineWidth = 2; g.stroke();
    ellipse(g, 118, 745, 16, 16); g.fillStyle = TEAM_COLORS[0].main; g.fill(); g.strokeStyle = '#d9b25a'; g.stroke();
    this.pres.draw(g, 118, 728, 2.6);
    g.restore();
    txt(g, 'President Hale', 118, 776, 13, { color: '#d8e8ff' });

    // ---- stats panel ----
    panel(g, 502, 560, 200, 230, { r: 16, top: 'rgba(40,48,30,0.85)', bottom: 'rgba(15,18,10,0.85)' });
    txt(g, 'SERVICE RECORD', 602, 588, 14, { color: '#d9b25a' });
    const st = s.stats;
    const rows = [['Battles', st.matches], ['Victories', st.wins], ['Win rate', st.matches ? Math.round((st.wins / st.matches) * 100) + '%' : '-'], ['3-Star wins', st.threeStars], ['Towers razed', st.towersDestroyed], ['Best', s.bestTrophies]];
    rows.forEach(([k, v], i) => { txt(g, k, 518, 620 + i * 27, 14, { align: 'left', color: '#c9c2a8' }); txt(g, String(v), 688, 620 + i * 27, 15, { align: 'right' }); });

    // ---- HQ radio ticker ----
    panel(g, 18, 1000, VIEW_W - 36, 44, { r: 10, top: '#1d2116', bottom: '#0e100a', rivets: false });
    g.save(); g.beginPath(); g.rect(130, 1002, VIEW_W - 160, 40); g.clip();
    const msg = RADIO.join('     ★     ');
    g.font = '15px Russo, sans-serif';
    const mw = g.measureText(msg).width + 120;
    const off = (this.t * 60) % mw;
    txt(g, msg, VIEW_W - off, 1022, 15, { align: 'left', color: '#b9e08a', shadow: false });
    txt(g, msg, VIEW_W - off + mw, 1022, 15, { align: 'left', color: '#b9e08a', shadow: false });
    g.restore();
    roundRect(g, 24, 1006, 100, 32, 8); g.fillStyle = Math.sin(this.t * 5) > 0 ? '#a8231c' : '#7a1a14'; g.fill();
    txt(g, 'HQ RADIO', 74, 1022, 13);
    // supply drop teaser
    const ready = Date.now() - (s.lastDaily || 0) >= 4 * 3600 * 1000;
    if (ready) {
      const bx = VIEW_W - 92, by = 1080 + Math.sin(this.t * 3) * 4;
      g.drawImage(ASSETS.icons.crate, bx - 40, by - 40, 80, 80);
      txt(g, 'FREE!', bx, by + 30, 15, { color: '#ffd76a' });
    }
    txt(g, `Deck avg elixir ${(s.deck.reduce((a, id) => a + (CARDS[id]?.cost || 0), 0) / s.deck.length).toFixed(1)}`, 30, 1082, 14, { align: 'left', color: '#9aa27a' });
    txt(g, `Cards unlocked ${s.unlocked.length}/${Object.keys(CARDS).length}`, 30, 1104, 14, { align: 'left', color: '#9aa27a' });

    // ---- play + difficulty ----
    for (const b of this.buttons) b.draw(g, this.t);
    const D = DIFFICULTIES[s.difficulty];
    panel(g, VIEW_W / 2 - 92, 934, 184, 46, { r: 10, top: '#2a2f22', bottom: '#14170f', rivets: false });
    txt(g, D.name.toUpperCase(), VIEW_W / 2, 951, 18, { font: FONT_TITLE, color: D.color });
    txt(g, `Rewards x${D.reward}`, VIEW_W / 2, 970, 11, { color: '#c9c2a8' });
  }
}

let _smoke = null;
function smokeTex() {
  if (_smoke) return _smoke;
  const { c, g } = makeCanvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(60,55,50,0.9)'); gr.addColorStop(1, 'rgba(60,55,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _smoke = c;
  return c;
}
