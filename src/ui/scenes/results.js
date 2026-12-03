// Results screen: victory/defeat, stars, trophy change, rewards and battle statistics.
import { VIEW_W, VIEW_H, FONT_TITLE, TEAM_COLORS } from '../../core/config.js';
import { ASSETS } from '../../art/assets.js';
import { getSave, save, addXp } from '../../core/save.js';
import { arenaFor } from '../../data/arenas.js';
import { audio } from '../../core/audio.js';
import { President } from '../../art/president.js';
import { formatTime, easeOutBack } from '../../core/math.js';
import { roundRect, ellipse } from '../../art/paint.js';
import { txt, panel, Button, hazard } from '../widgets.js';
import { game } from '../../main.js';
import { vrand } from '../../core/rng.js';

export class ResultsScene {
  constructor(sum) {
    this.sum = sum;
    this.t = 0;
    const s = getSave();
    const win = sum.winner === 0, loss = sum.winner === 1;
    const D = sum.difficulty;
    const before = s.trophies;
    const arenaBefore = arenaFor(before);
    this.trophyDelta = win ? Math.round((26 + sum.crowns[0] * 2) * (0.6 + D.reward * 0.4)) : loss ? -Math.min(before, Math.round(14 + D.reward * 4)) : 0;
    this.gold = Math.round((win ? 60 : loss ? 15 : 30) * D.reward + sum.crowns[0] * 15);
    this.gems = win && sum.crowns[0] === 3 ? 5 : win ? 1 : 0;
    this.xp = win ? 40 : loss ? 15 : 25;
    s.trophies = Math.max(0, s.trophies + this.trophyDelta);
    s.bestTrophies = Math.max(s.bestTrophies, s.trophies);
    s.gold += this.gold; s.gems += this.gems;
    this.leveled = addXp(this.xp);
    s.stats.matches++;
    if (win) s.stats.wins++; else if (loss) s.stats.losses++; else s.stats.draws++;
    if (win && sum.crowns[0] === 3) s.stats.threeStars++;
    s.stats.damageDealt += sum.stats.damageDealt;
    const arenaAfter = arenaFor(s.trophies);
    this.newArena = arenaAfter !== arenaBefore && s.trophies > before ? arenaAfter : null;
    save();
    this.trophyShown = before;
    this.trophyTarget = s.trophies;
    this.pres = new President(0);
    this.pres.set(win ? 'cheer' : loss ? 'shock' : 'idle', 99, win ? 'win' : loss ? 'lose' : 'idle');
    this.confetti = [];
    if (win) for (let i = 0; i < 120; i++) this.confetti.push({ x: vrand(0, VIEW_W), y: vrand(-600, 0), vy: vrand(80, 200), vx: vrand(-30, 30), r: vrand(0, 6), vr: vrand(-6, 6), c: ['#ffd76a', '#3f8cff', '#8fbf3a', '#f4ecd0', '#ff6a4a'][i % 5] });
    this.btnAgain = new Button({ x: 40, y: VIEW_H - 130, w: 300, h: 90, label: 'PLAY AGAIN', color: 'gold', size: 30 });
    this.btnMenu = new Button({ x: VIEW_W - 340, y: VIEW_H - 130, w: 300, h: 90, label: 'HQ', color: 'steel', size: 32, sub: 'Return to menu' });
    this.buttons = [this.btnAgain, this.btnMenu];
    this.starsShown = 0;
    this.starT = 0;
  }

  enter() { audio.playMusic('menu'); }

  onDown(x, y) { for (const b of this.buttons) if (b.contains(x, y)) b.pressed = true; }
  onUp(x, y) {
    for (const b of this.buttons) {
      const hit = b.pressed && b.contains(x, y); b.pressed = false;
      if (!hit) continue;
      audio.play('click');
      if (b === this.btnAgain) import('./battle.js').then(({ BattleScene }) => game.goto(() => new BattleScene()));
      else import('./menu.js').then(({ MenuScene }) => game.goto(() => new MenuScene()));
    }
  }

  update(dt) {
    this.t += dt;
    for (const b of this.buttons) b.update(dt, game.mouse.x, game.mouse.y);
    this.pres.update(dt, null);
    if (this.t > 0.8) {
      this.starT += dt;
      if (this.starsShown < this.sum.crowns[0] && this.starT > 0.45) { this.starsShown++; this.starT = 0; audio.play('star', { vol: 0.9, pitch: 1 + this.starsShown * 0.12 }); }
    }
    if (this.t > 1.8) {
      const d = this.trophyTarget - this.trophyShown;
      if (Math.abs(d) > 0.5) { this.trophyShown += Math.sign(d) * Math.max(1, Math.abs(d) * dt * 3); if (Math.random() < 0.3) audio.play('coin', { vol: 0.3, throttle: 0.06 }); }
      else this.trophyShown = this.trophyTarget;
    }
    for (const c of this.confetti) { c.y += c.vy * dt; c.x += c.vx * dt + Math.sin(this.t * 2 + c.r) * 20 * dt; c.r += c.vr * dt; if (c.y > VIEW_H + 20) { c.y = -20; c.x = vrand(0, VIEW_W); } }
  }

  draw(g) {
    const sum = this.sum, win = sum.winner === 0, loss = sum.winner === 1;
    const gr = g.createLinearGradient(0, 0, 0, VIEW_H);
    if (win) { gr.addColorStop(0, '#2a3a5a'); gr.addColorStop(0.5, '#1a2236'); gr.addColorStop(1, '#0a0e16'); }
    else if (loss) { gr.addColorStop(0, '#4a1a14'); gr.addColorStop(0.5, '#2a0e0a'); gr.addColorStop(1, '#0e0605'); }
    else { gr.addColorStop(0, '#3a3a2e'); gr.addColorStop(1, '#0e0e0a'); }
    g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H);
    // light rays
    g.save(); g.translate(VIEW_W / 2, 220); g.rotate(this.t * 0.15);
    for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = win ? 'rgba(255,220,120,0.06)' : 'rgba(255,255,255,0.025)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-60, -900); g.lineTo(60, -900); g.closePath(); g.fill(); }
    g.restore();
    // banner
    const k = easeOutBack(Math.min(1, this.t * 2));
    g.save(); g.translate(VIEW_W / 2, 150); g.scale(k, k);
    hazard(g, -300, -64, 600, 8);
    hazard(g, -300, 56, 600, 8);
    txt(g, win ? 'VICTORY' : loss ? 'DEFEAT' : 'DRAW', 0, 0, 96, { font: FONT_TITLE, color: win ? '#ffd76a' : loss ? '#ff6a4a' : '#e0e0d0', sw: 10 });
    g.restore();
    const reasonTxt = { king: win ? 'Enemy HQ destroyed!' : 'Your HQ has fallen!', time: 'More towers destroyed', suddendeath: 'Won in sudden death', tiebreak: 'Decided by tower health', surrender: 'You surrendered', draw: 'Nobody broke through' }[sum.reason] || '';
    txt(g, reasonTxt, VIEW_W / 2, 236, 20, { color: '#f4ecd0' });

    // stars
    for (let i = 0; i < 3; i++) {
      const has = i < this.starsShown;
      const x = VIEW_W / 2 + (i - 1) * 110, y = 330 - (i === 1 ? 16 : 0);
      const s = has ? 92 * (1 + Math.max(0, 0.3 - this.starT) * (i === this.starsShown - 1 ? 1.5 : 0)) : 80;
      g.drawImage(has ? ASSETS.icons.star : ASSETS.icons.starEmpty, x - s / 2, y - s / 2, s, s);
    }

    // president
    panel(g, 30, 410, 230, 270, { r: 16, top: 'rgba(30,38,24,0.9)', bottom: 'rgba(10,12,8,0.9)' });
    roundRect(g, 75, 600, 140, 60, 6); g.fillStyle = '#3a2a1a'; g.fill();
    ellipse(g, 145, 630, 18, 18); g.fillStyle = TEAM_COLORS[0].main; g.fill(); g.strokeStyle = '#d9b25a'; g.lineWidth = 2; g.stroke();
    this.pres.draw(g, 145, 606, 3);

    // rewards
    panel(g, 280, 410, 410, 270, { r: 16 });
    txt(g, 'REWARDS', 485, 440, 22, { font: FONT_TITLE, color: '#ffd76a' });
    g.drawImage(ASSETS.icons.trophy, 300, 462, 56, 56);
    txt(g, String(Math.round(this.trophyShown)), 366, 492, 32, { align: 'left', font: FONT_TITLE });
    const d = this.trophyDelta;
    txt(g, (d >= 0 ? '+' : '') + d, 660, 492, 30, { align: 'right', font: FONT_TITLE, color: d > 0 ? '#8fff6a' : d < 0 ? '#ff6a4a' : '#ddd' });
    const items = [['gold', `+${this.gold}`, '#ffd76a'], ['gem', `+${this.gems}`, '#b8ffcf']];
    items.forEach(([ic, v, c], i) => { g.drawImage(ASSETS.icons[ic], 306 + i * 190, 538, 44, 44); txt(g, v, 360 + i * 190, 560, 26, { align: 'left', color: c, font: FONT_TITLE }); });
    txt(g, `+${this.xp} XP${this.leveled ? '  •  LEVEL UP!' : ''}`, 485, 612, 18, { color: this.leveled ? '#ffd76a' : '#a8d0ff' });
    if (this.newArena) txt(g, `NEW ARENA: ${this.newArena.name.toUpperCase()}`, 485, 648, 18, { color: '#ffd76a' });

    // stats
    panel(g, 30, 700, VIEW_W - 60, 380, { r: 16 });
    txt(g, 'BATTLE REPORT', VIEW_W / 2, 732, 22, { font: FONT_TITLE, color: '#d9b25a' });
    txt(g, 'YOU', 470, 770, 16, { color: TEAM_COLORS[0].light });
    txt(g, 'ENEMY', 610, 770, 16, { color: TEAM_COLORS[1].light });
    const S = sum.stats, E = sum.enemyStats;
    const rows = [
      ['Damage dealt', S.damageDealt, E.damageDealt], ['Units deployed', S.unitsDeployed, E.unitsDeployed], ['Cards played', S.cardsPlayed, E.cardsPlayed],
      ['Elixir spent', S.elixirSpent, E.elixirSpent], ['Enemies eliminated', S.kills, E.kills], ['Towers destroyed', sum.crowns[0], sum.crowns[1]],
    ];
    rows.forEach(([label, a, b], i) => {
      const y = 806 + i * 38;
      if (i % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(50, y - 17, VIEW_W - 100, 34); }
      txt(g, label, 66, y, 17, { align: 'left', color: '#c9c2a8' });
      txt(g, String(Math.round(a)), 470, y, 19, { color: a >= b ? '#fff' : '#bbb' });
      txt(g, String(Math.round(b)), 610, y, 19, { color: b > a ? '#fff' : '#bbb' });
    });
    txt(g, `Battle time ${formatTime(sum.time)}  •  Elixir wasted ${sum.leaked.toFixed(1)}  •  ${sum.difficulty.name} AI`, VIEW_W / 2, 1050, 14, { color: '#9aa27a' });

    for (const b of this.buttons) b.draw(g, this.t);
    for (const c of this.confetti) { g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.fillStyle = c.c; g.fillRect(-4, -2, 8, 4); g.restore(); }
  }
}
