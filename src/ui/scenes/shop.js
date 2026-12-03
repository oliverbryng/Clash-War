// Shop: free supply drops, card purchases with gold and a gem exchange. No real money involved.
import { VIEW_W, VIEW_H, FONT_TITLE } from '../../core/config.js';
import { ASSETS } from '../../art/assets.js';
import { getSave, save } from '../../core/save.js';
import { CARDS, ALL_CARD_IDS, RARITY } from '../../data/cards.js';
import { audio } from '../../core/audio.js';
import { easeOutBack } from '../../core/math.js';
import { txt, panel, Button, currencyPill } from '../widgets.js';
import { game } from '../../main.js';
import { vrand } from '../../core/rng.js';

const DROP_COOLDOWN = 4 * 3600 * 1000;

export class ShopScene {
  constructor() {
    this.t = 0;
    this.s = getSave();
    this.popups = [];
    this.btnBack = new Button({ x: 12, y: 14, w: 110, h: 54, label: 'BACK', color: 'steel', size: 20 });
    this.btnDrop = new Button({ x: VIEW_W - 250, y: 228, w: 210, h: 70, label: 'OPEN', color: 'gold', size: 26 });
    this.btnGems = new Button({ x: VIEW_W - 250, y: 418, w: 210, h: 62, label: '50', color: 'green', size: 24, icon: 'gem' });
    this.offers = ALL_CARD_IDS.filter((id) => CARDS[id].price > 0).map((id, i) => ({
      id, btn: new Button({ x: 0, y: 0, w: 150, h: 50, label: String(CARDS[id].price), color: 'gold', size: 20, icon: 'gold' }),
    }));
    this.buttons = [this.btnBack, this.btnDrop, this.btnGems, ...this.offers.map((o) => o.btn)];
    this.scroll = 0;
  }

  dropReady() { return Date.now() - (this.s.lastDaily || 0) >= DROP_COOLDOWN; }

  onDown(x, y) { for (const b of this.buttons) if (b.contains(x, y)) b.pressed = true; }
  onUp(x, y) {
    for (const b of this.buttons) {
      const hit = b.pressed && b.contains(x, y); b.pressed = false;
      if (!hit) continue;
      if (b === this.btnBack) { audio.play('click'); import('./menu.js').then(({ MenuScene }) => game.goto(() => new MenuScene())); return; }
      if (b === this.btnDrop) {
        if (!this.dropReady()) { audio.play('error'); continue; }
        const gold = Math.round(vrand(120, 260)), gems = Math.random() < 0.35 ? 5 : 0;
        this.s.gold += gold; this.s.gems += gems; this.s.lastDaily = Date.now(); save();
        audio.play('bigExplosion', { vol: 0.3 }); audio.play('coin');
        this.popup(`+${gold} GOLD${gems ? `  +${gems} GEMS` : ''}`);
      }
      if (b === this.btnGems) {
        if (this.s.gems < 50) { audio.play('error'); this.popup('Not enough gems'); continue; }
        this.s.gems -= 50; this.s.gold += 600; save(); audio.play('coin'); this.popup('+600 GOLD');
      }
      for (const o of this.offers) if (o.btn === b) {
        const c = CARDS[o.id];
        if (this.s.unlocked.includes(o.id)) continue;
        if (this.s.gold < c.price) { audio.play('error'); this.popup('Not enough gold'); continue; }
        this.s.gold -= c.price; this.s.unlocked.push(o.id); save();
        audio.play('star', { vol: 0.9 }); audio.play('coin');
        this.popup(`${c.name} unlocked!`);
      }
    }
  }
  popup(text) { this.popups.push({ text, t: 0 }); }

  update(dt) {
    this.t += dt;
    for (const b of this.buttons) b.update(dt, game.mouse.x, game.mouse.y);
    this.popups = this.popups.filter((p) => (p.t += dt) < 1.8);
    this.btnDrop.enabled = this.dropReady();
    this.btnGems.enabled = this.s.gems >= 50;
  }

  draw(g) {
    const gr = g.createLinearGradient(0, 0, 0, VIEW_H);
    gr.addColorStop(0, '#1d2633'); gr.addColorStop(1, '#090c10');
    g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H);
    this.btnBack.draw(g, this.t);
    txt(g, 'SUPPLY DEPOT', VIEW_W / 2 + 40, 42, 36, { font: FONT_TITLE, color: '#ffd76a' });
    currencyPill(g, 180, 88, 170, 'gold', this.s.gold);
    currencyPill(g, 400, 88, 140, 'gem', this.s.gems, '#b8ffcf');

    // supply drop
    panel(g, 30, 150, VIEW_W - 60, 170, { r: 16, top: '#3a3420', bottom: '#1a170c' });
    const bob = Math.sin(this.t * 2) * 5;
    g.drawImage(ASSETS.icons.crate, 50, 170 + bob, 130, 130);
    txt(g, 'SUPPLY DROP', 200, 190, 24, { align: 'left', font: FONT_TITLE, color: '#ffd76a' });
    txt(g, 'Free gold & gems every 4 hours', 200, 222, 15, { align: 'left', color: '#d9d2b8' });
    if (!this.dropReady()) {
      const left = DROP_COOLDOWN - (Date.now() - this.s.lastDaily);
      const h = Math.floor(left / 3600000), m = Math.floor((left % 3600000) / 60000), sec = Math.floor((left % 60000) / 1000);
      txt(g, `Next drop in ${h}h ${String(m).padStart(2, '0')}m ${String(sec).padStart(2, '0')}s`, 200, 252, 15, { align: 'left', color: '#ffb070' });
    }
    this.btnDrop.draw(g, this.t);

    // gem exchange
    panel(g, 30, 340, VIEW_W - 60, 160, { r: 16, top: '#1f3a2a', bottom: '#0c1a12' });
    g.drawImage(ASSETS.icons.gem, 60, 370, 70, 70);
    g.drawImage(ASSETS.icons.gold, 120, 400, 60, 60);
    txt(g, 'WAR CHEST', 200, 385, 24, { align: 'left', font: FONT_TITLE, color: '#b8ffcf' });
    txt(g, 'Exchange 50 gems for 600 gold', 200, 416, 15, { align: 'left', color: '#d9d2b8' });
    txt(g, 'Earn gems by winning battles', 200, 442, 13, { align: 'left', color: '#9ab8a8' });
    this.btnGems.draw(g, this.t);

    // card offers
    txt(g, 'CLASSIFIED HARDWARE', VIEW_W / 2, 540, 22, { font: FONT_TITLE, color: '#d9b25a' });
    this.offers.forEach((o, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const x = 34 + col * 166, y = 570 + row * 270;
      const c = CARDS[o.id];
      const owned = this.s.unlocked.includes(o.id);
      g.drawImage(ASSETS.cards[o.id], x + 8, y, 136, 170);
      txt(g, RARITY[c.rarity].name, x + 76, y + 186, 12, { color: RARITY[c.rarity].glow });
      o.btn.x = x + 1; o.btn.y = y + 200;
      o.btn.visible = !owned;
      if (owned) { panel(g, x + 6, y + 200, 140, 46, { r: 10, top: '#3f6a12', bottom: '#1f3a08', rivets: false }); txt(g, 'OWNED', x + 76, y + 222, 18); }
      else { o.btn.enabled = this.s.gold >= c.price; o.btn.draw(g, this.t); }
    });

    for (const p of this.popups) {
      const k = easeOutBack(Math.min(1, p.t * 4));
      g.globalAlpha = Math.min(1, (1.8 - p.t) * 3);
      g.save(); g.translate(VIEW_W / 2, 640 - p.t * 30); g.scale(k, k);
      panel(g, -220, -36, 440, 72, { r: 16, top: '#5a4a14', bottom: '#2a2208' });
      txt(g, p.text, 0, 0, 24, { font: FONT_TITLE, color: '#ffd76a', maxW: 400 });
      g.restore(); g.globalAlpha = 1;
    }
  }
}
