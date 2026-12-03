// Settings overlay (modal): audio volumes, screen shake, particles, FPS counter, progress reset.
import { VIEW_W, VIEW_H, FONT_TITLE } from '../../core/config.js';
import { getSave, save, resetSave } from '../../core/save.js';
import { audio } from '../../core/audio.js';
import { easeOutBack } from '../../core/math.js';
import { txt, panel, Button, Slider, Toggle } from '../widgets.js';
import { game } from '../../main.js';

export class SettingsOverlay {
  constructor() {
    this.t = 0;
    const s = getSave().settings;
    const x = 120;
    this.sliders = [
      new Slider({ x, y: 400, w: 480, value: s.music, label: 'Music', onChange: (v) => { s.music = v; audio.setVolumes(s.sfx, s.music); } }),
      new Slider({ x, y: 490, w: 480, value: s.sfx, label: 'Sound effects', onChange: (v) => { s.sfx = v; audio.setVolumes(s.sfx, s.music); } }),
    ];
    this.toggles = [
      new Toggle({ x, y: 570, label: 'Screen shake', value: s.shake, onChange: (v) => { s.shake = v; } }),
      new Toggle({ x, y: 630, label: 'Particles', value: s.particles, options: ['high', 'low'], onChange: (v) => { s.particles = v; } }),
      new Toggle({ x, y: 690, label: 'Show FPS', value: s.showFps, onChange: (v) => { s.showFps = v; } }),
    ];
    this.btnReset = new Button({ x: VIEW_W / 2 - 150, y: 760, w: 300, h: 54, label: 'RESET PROGRESS', color: 'red', size: 18 });
    this.btnClose = new Button({ x: VIEW_W / 2 - 130, y: 850, w: 260, h: 70, label: 'DONE', color: 'green', size: 28 });
    this.confirm = false;
    this.dragSlider = null;
  }
  onDown(x, y) {
    for (const s of this.sliders) if (s.contains(x, y)) { this.dragSlider = s; s.set(x); return; }
    for (const b of [this.btnReset, this.btnClose]) if (b.contains(x, y)) b.pressed = true;
  }
  onMove(x) { if (this.dragSlider) this.dragSlider.set(x); }
  onUp(x, y) {
    if (this.dragSlider) { this.dragSlider = null; audio.play('click'); save(); return; }
    for (const t of this.toggles) if (t.contains(x, y)) { t.click(); save(); }
    if (this.btnReset.pressed && this.btnReset.contains(x, y)) {
      audio.play('click');
      if (!this.confirm) { this.confirm = true; this.btnReset.label = 'TAP AGAIN TO CONFIRM'; }
      else { resetSave(); this.btnReset.label = 'PROGRESS RESET'; this.btnReset.enabled = false; import('./menu.js').then(({ MenuScene }) => { game.overlay = null; game.goto(() => new MenuScene()); }); }
    }
    if (this.btnClose.pressed && this.btnClose.contains(x, y)) { audio.play('click'); save(); game.overlay = null; }
    this.btnReset.pressed = this.btnClose.pressed = false;
  }
  onKey(k) { if (k === 'Escape') { save(); game.overlay = null; } }
  update(dt) {
    this.t += dt;
    for (const b of [this.btnReset, this.btnClose]) b.update(dt, game.mouse.x, game.mouse.y);
  }
  draw(g) {
    g.fillStyle = `rgba(0,0,0,${Math.min(0.7, this.t * 3)})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
    const k = easeOutBack(Math.min(1, this.t * 3.5));
    g.save(); g.translate(VIEW_W / 2, 620); g.scale(k, k); g.translate(-VIEW_W / 2, -620);
    panel(g, 80, 280, VIEW_W - 160, 670, { r: 20 });
    txt(g, 'SETTINGS', VIEW_W / 2, 330, 40, { font: FONT_TITLE, color: '#ffd76a' });
    for (const s of this.sliders) s.draw(g);
    for (const t of this.toggles) t.draw(g);
    this.btnReset.draw(g, this.t);
    this.btnClose.draw(g, this.t);
    txt(g, 'Press F to toggle FPS • Keys 1-4 select cards', VIEW_W / 2, 930, 13, { color: '#9aa27a' });
    g.restore();
  }
}
