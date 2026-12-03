// Deck builder + card collection with card details, stats and deck swapping.
import { VIEW_W, VIEW_H, FONT_TITLE } from '../../core/config.js';
import { ASSETS } from '../../art/assets.js';
import { getSave, save } from '../../core/save.js';
import { CARDS, ALL_CARD_IDS, RARITY, cardStats } from '../../data/cards.js';
import { audio } from '../../core/audio.js';
import { roundRect } from '../../art/paint.js';
import { easeOutBack, clamp } from '../../core/math.js';
import { txt, panel, Button } from '../widgets.js';
import { game } from '../../main.js';

export function syncUnlocks() {
  const s = getSave();
  const fresh = [];
  for (const id of ALL_CARD_IDS) {
    const c = CARDS[id];
    if (!s.unlocked.includes(id) && c.unlock > 0 && s.trophies >= c.unlock) { s.unlocked.push(id); fresh.push(id); }
  }
  if (fresh.length) save();
  return fresh;
}

const DW = 120, DH = 150;
const CW = 128, CH = 160;
const COLL_Y = 560, COLL_BOTTOM = VIEW_H - 8;

export class DeckScene {
  constructor(tab = 'deck') {
    this.t = 0;
    this.s = getSave();
    this.fresh = syncUnlocks();
    this.scroll = tab === 'collection' ? 0 : 0;
    this.vel = 0;
    this.drag = null;
    this.detail = null;       // { id, t, fromDeck }
    this.swapId = null;       // card waiting to be placed into the deck
    this.btnBack = new Button({ x: 12, y: 14, w: 110, h: 54, label: 'BACK', color: 'steel', size: 20 });
    this.btnUse = new Button({ x: 0, y: 0, w: 200, h: 62, label: 'USE', color: 'green', size: 26 });
    this.btnClose = new Button({ x: 0, y: 0, w: 200, h: 62, label: 'CLOSE', color: 'steel', size: 22 });
    this.order = ALL_CARD_IDS.slice().sort((a, b) => this.isUnlocked(b) - this.isUnlocked(a) || CARDS[a].cost - CARDS[b].cost);
  }

  isUnlocked(id) { return this.s.unlocked.includes(id); }
  deckRect(i) { const col = i % 4, row = Math.floor(i / 4); return { x: 54 + col * (DW + 18), y: 140 + row * (DH + 22), w: DW, h: DH }; }
  collRect(i) { const col = i % 4, row = Math.floor(i / 4); return { x: 34 + col * (CW + 32), y: COLL_Y + 50 + row * (CH + 44) - this.scroll, w: CW, h: CH }; }
  maxScroll() { const rows = Math.ceil(this.order.length / 4); return Math.max(0, 50 + rows * (CH + 44) - (COLL_BOTTOM - COLL_Y)); }

  hit(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

  onDown(x, y) {
    if (this.detail) {
      for (const b of [this.btnUse, this.btnClose]) if (b.contains(x, y)) b.pressed = true;
      return;
    }
    if (this.btnBack.contains(x, y)) { this.btnBack.pressed = true; return; }
    this.drag = { x, y, sy: this.scroll, moved: false, lastY: y, inColl: y > COLL_Y };
    this.vel = 0;
  }
  onMove(x, y) {
    const d = this.drag;
    if (!d) return;
    if (Math.abs(y - d.y) > 8) d.moved = true;
    if (d.inColl && d.moved) {
      this.vel = (d.lastY - y) * 60;
      d.lastY = y;
      this.scroll = clamp(d.sy - (y - d.y), -60, this.maxScroll() + 60);
    }
  }
  onWheel(dy) { this.scroll = clamp(this.scroll + dy * 0.6, 0, this.maxScroll()); }

  onUp(x, y) {
    if (this.detail) {
      const D = this.detail;
      if (this.btnUse.pressed && this.btnUse.contains(x, y) && this.btnUse.visible) {
        audio.play('click');
        this.swapId = D.id; this.detail = null;
      } else if (this.btnClose.pressed && this.btnClose.contains(x, y)) { audio.play('click'); this.detail = null; }
      else if (!this.btnUse.pressed && !this.btnClose.pressed && !this.hit({ x: 60, y: 200, w: VIEW_W - 120, h: 820 }, x, y)) this.detail = null;
      this.btnUse.pressed = this.btnClose.pressed = false;
      return;
    }
    if (this.btnBack.pressed) {
      this.btnBack.pressed = false;
      if (this.btnBack.contains(x, y)) { audio.play('click'); import('./menu.js').then(({ MenuScene }) => game.goto(() => new MenuScene())); }
      return;
    }
    const d = this.drag; this.drag = null;
    if (!d || d.moved) return;
    // deck slot tap
    for (let i = 0; i < 8; i++) {
      if (this.hit(this.deckRect(i), x, y)) {
        if (this.swapId) {
          const deck = this.s.deck;
          const existing = deck.indexOf(this.swapId);
          if (existing >= 0) { [deck[existing], deck[i]] = [deck[i], deck[existing]]; }
          else deck[i] = this.swapId;
          this.swapId = null; save(); audio.play('deploy', { vol: 0.6 });
        } else this.openDetail(this.s.deck[i], true);
        return;
      }
    }
    if (y > COLL_Y) {
      for (let i = 0; i < this.order.length; i++) {
        if (this.hit(this.collRect(i), x, y)) { this.swapId = null; this.openDetail(this.order[i], false); return; }
      }
    }
    this.swapId = null;
  }

  openDetail(id, fromDeck) {
    this.detail = { id, t: 0, fromDeck };
    audio.play('cardSelect');
    const unlocked = this.isUnlocked(id);
    const inDeck = this.s.deck.includes(id);
    this.btnUse.visible = unlocked && !inDeck;
    this.btnUse.label = 'USE';
    this.btnUse.x = VIEW_W / 2 - 210; this.btnUse.y = 930;
    this.btnClose.x = this.btnUse.visible ? VIEW_W / 2 + 10 : VIEW_W / 2 - 100; this.btnClose.y = 930;
    this.btnUse.appear = this.btnClose.appear = 0;
  }

  update(dt) {
    this.t += dt;
    for (const b of [this.btnBack, this.btnUse, this.btnClose]) b.update(dt, game.mouse.x, game.mouse.y);
    if (this.detail) this.detail.t += dt;
    if (!this.drag) {
      this.scroll += this.vel * dt; this.vel *= Math.pow(0.04, dt);
      const m = this.maxScroll();
      if (this.scroll < 0) this.scroll += (0 - this.scroll) * Math.min(1, dt * 12);
      if (this.scroll > m) this.scroll += (m - this.scroll) * Math.min(1, dt * 12);
    }
  }

  draw(g) {
    const gr = g.createLinearGradient(0, 0, 0, VIEW_H);
    gr.addColorStop(0, '#232a1a'); gr.addColorStop(1, '#0c0e09');
    g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H);
    // camo backdrop texture
    g.globalAlpha = 0.06;
    for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#8a9440' : '#000'; g.beginPath(); g.ellipse((i * 137) % VIEW_W, (i * 251) % VIEW_H, 80, 40, i, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;

    this.btnBack.draw(g, this.t);
    txt(g, 'ARMORY', VIEW_W / 2, 42, 40, { font: FONT_TITLE, color: '#ffd76a' });
    const deck = this.s.deck;
    const avg = deck.reduce((a, id) => a + CARDS[id].cost, 0) / deck.length;
    panel(g, 30, 96, VIEW_W - 60, 444, { r: 16 });
    txt(g, 'BATTLE DECK', 54, 120, 18, { align: 'left', color: '#d9b25a' });
    g.drawImage(ASSETS.icons.elixir, VIEW_W - 186, 103, 34, 34);
    txt(g, `Avg ${avg.toFixed(1)}`, VIEW_W - 54, 120, 18, { align: 'right' });
    for (let i = 0; i < 8; i++) {
      const r = this.deckRect(i);
      const wob = this.swapId ? Math.sin(this.t * 14 + i) * 0.03 : 0;
      g.save(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.rotate(wob);
      g.drawImage(ASSETS.cards[deck[i]], -r.w / 2, -r.h / 2, r.w, r.h);
      if (this.swapId) { roundRect(g, -r.w / 2, -r.h / 2, r.w, r.h, 11); g.strokeStyle = `rgba(255,215,106,${0.5 + Math.sin(this.t * 8) * 0.4})`; g.lineWidth = 3; g.stroke(); }
      g.restore();
    }
    if (this.swapId) {
      panel(g, 80, 476, VIEW_W - 160, 50, { r: 12, top: '#5a4a14', bottom: '#2a2208', rivets: false });
      txt(g, `Tap a deck card to replace with ${CARDS[this.swapId].name}`, VIEW_W / 2, 501, 16, { maxW: VIEW_W - 190 });
    }

    // collection
    txt(g, `COLLECTION  ${this.s.unlocked.length}/${ALL_CARD_IDS.length}`, VIEW_W / 2, COLL_Y + 18, 20, { font: FONT_TITLE, color: '#d9b25a' });
    g.save();
    g.beginPath(); g.rect(0, COLL_Y + 36, VIEW_W, COLL_BOTTOM - COLL_Y - 36); g.clip();
    for (let i = 0; i < this.order.length; i++) {
      const id = this.order[i];
      const r = this.collRect(i);
      if (r.y > VIEW_H || r.y + r.h < COLL_Y) continue;
      const unlocked = this.isUnlocked(id);
      const inDeck = deck.includes(id);
      g.drawImage(ASSETS.cards[id], r.x, r.y, r.w, r.h);
      if (!unlocked) {
        roundRect(g, r.x, r.y, r.w, r.h, 11); g.fillStyle = 'rgba(8,10,6,0.72)'; g.fill();
        g.drawImage(ASSETS.icons.lock, r.x + r.w / 2 - 22, r.y + r.h / 2 - 34, 44, 44);
        const c = CARDS[id];
        txt(g, `${c.unlock} 🏆`.replace(' 🏆', ''), r.x + r.w / 2, r.y + r.h / 2 + 22, 15, { color: '#ffd76a' });
        g.drawImage(ASSETS.icons.trophy, r.x + r.w / 2 - 12, r.y + r.h / 2 + 32, 24, 24);
      }
      if (inDeck) {
        roundRect(g, r.x + r.w / 2 - 40, r.y + r.h + 4, 80, 22, 8); g.fillStyle = '#3f6a12'; g.fill();
        txt(g, 'IN DECK', r.x + r.w / 2, r.y + r.h + 15, 12);
      } else if (unlocked) {
        txt(g, RARITY[CARDS[id].rarity].name, r.x + r.w / 2, r.y + r.h + 15, 12, { color: RARITY[CARDS[id].rarity].glow });
      }
      if (this.fresh.includes(id)) { roundRect(g, r.x - 6, r.y - 8, 54, 22, 8); g.fillStyle = '#c0301a'; g.fill(); txt(g, 'NEW!', r.x + 21, r.y + 3, 13); }
    }
    g.restore();
    // scroll fade
    const fg = g.createLinearGradient(0, COLL_BOTTOM - 40, 0, COLL_BOTTOM);
    fg.addColorStop(0, 'rgba(12,14,9,0)'); fg.addColorStop(1, 'rgba(12,14,9,1)');
    g.fillStyle = fg; g.fillRect(0, COLL_BOTTOM - 40, VIEW_W, 48);

    if (this.detail) this.drawDetail(g);
  }

  drawDetail(g) {
    const D = this.detail, c = CARDS[D.id];
    const k = easeOutBack(Math.min(1, D.t * 3.5));
    g.fillStyle = `rgba(0,0,0,${0.7 * Math.min(1, D.t * 4)})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.save();
    g.translate(VIEW_W / 2, 610); g.scale(k, k); g.translate(-VIEW_W / 2, -610);
    panel(g, 60, 200, VIEW_W - 120, 820, { r: 20, glow: RARITY[c.rarity].glow });
    g.drawImage(ASSETS.cards[D.id], VIEW_W / 2 - 108, 226, 216, 270);
    txt(g, c.name.toUpperCase(), VIEW_W / 2, 528, 30, { font: FONT_TITLE, color: '#ffd76a', maxW: VIEW_W - 160 });
    txt(g, `${RARITY[c.rarity].name} • ${c.type === 'spell' ? 'Spell' : c.type === 'building' ? 'Defense' : 'Troop'} • ${c.cost} Elixir`, VIEW_W / 2, 560, 16, { color: RARITY[c.rarity].glow });
    // description (wrapped)
    g.font = '16px Russo, sans-serif';
    const words = c.desc.split(' '); let line = '', ly = 596;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (g.measureText(test).width > VIEW_W - 200) { txt(g, line, VIEW_W / 2, ly, 16, { color: '#e8e2cc' }); line = w; ly += 24; } else line = test;
    }
    if (line) txt(g, line, VIEW_W / 2, ly, 16, { color: '#e8e2cc' });
    // stats grid
    const rows = cardStats(c);
    const sy = 670;
    rows.forEach(([kk, v], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = 96 + col * ((VIEW_W - 192) / 2 + 8), y = sy + row * 52;
      panel(g, x, y, (VIEW_W - 200) / 2, 44, { r: 10, top: '#2a2f22', bottom: '#181b12', rivets: false });
      txt(g, kk, x + 12, y + 22, 14, { align: 'left', color: '#b9c79a' });
      txt(g, String(v), x + (VIEW_W - 200) / 2 - 12, y + 22, 17, { align: 'right' });
    });
    if (!this.isUnlocked(D.id)) txt(g, `Unlocks at ${c.unlock} trophies or in the Shop`, VIEW_W / 2, 900, 16, { color: '#ffb070' });
    g.restore();
    this.btnUse.draw(g, this.t);
    this.btnClose.draw(g, this.t);
  }
}
