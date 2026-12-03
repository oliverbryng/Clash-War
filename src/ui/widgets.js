// Reusable canvas UI widgets and drawing helpers with a premium military look.
import { roundRect, ellipse, shade } from '../art/paint.js';
import { FONT_TITLE, FONT_UI } from '../core/config.js';
import { audio } from '../core/audio.js';
import { ASSETS } from '../art/assets.js';
import { easeOutBack } from '../core/math.js';

export const COLORS = {
  green: ['#8fbf3a', '#4f7a1a'], gold: ['#ffd76a', '#c08a1a'], red: ['#ff6a4a', '#a8231c'], blue: ['#5aa8ff', '#1f5fb8'],
  steel: ['#8a9498', '#3e4649'], dark: ['#3a4030', '#1d2016'], olive: ['#8a9440', '#4a5320'],
};

export function txt(g, s, x, y, size, { color = '#f4ecd0', align = 'center', font = FONT_UI, stroke = 'rgba(0,0,0,0.85)', sw = null, baseline = 'middle', shadow = true, maxW = 0 } = {}) {
  let fs = size;
  g.font = `${fs}px ${font}`;
  if (maxW) while (g.measureText(s).width > maxW && fs > 6) { fs -= 0.5; g.font = `${fs}px ${font}`; }
  g.textAlign = align; g.textBaseline = baseline; g.lineJoin = 'round';
  if (shadow) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillText(s, x, y + Math.max(1.5, fs * 0.09)); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw ?? Math.max(2, fs * 0.16); g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
}

// Metal panel with rivets and subtle texture
export function panel(g, x, y, w, h, { r = 12, top = '#3b4230', bottom = '#1e2218', border = '#0b0d08', glow = null, rivets = true, alpha = 1 } = {}) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(g, x + 2, y + 4, w, h, r); g.fill();
  roundRect(g, x, y, w, h, r);
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fill();
  g.strokeStyle = border; g.lineWidth = 2.5; g.stroke();
  roundRect(g, x + 2.5, y + 2.5, w - 5, h - 5, r - 2); g.strokeStyle = glow || 'rgba(255,240,200,0.12)'; g.lineWidth = 1.2; g.stroke();
  if (rivets && w > 60 && h > 40) for (const [rx, ry] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) {
    ellipse(g, rx, ry, 2.4, 2.4); g.fillStyle = '#8a9296'; g.fill(); g.strokeStyle = '#1a1c18'; g.lineWidth = 0.8; g.stroke();
    ellipse(g, rx - 0.6, ry - 0.7, 0.9, 0.9); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fill();
  }
  g.restore();
}

// Hazard stripe band
export function hazard(g, x, y, w, h, a = 0.9) {
  g.save(); roundRect(g, x, y, w, h, 2); g.clip();
  g.globalAlpha = a;
  for (let i = -h; i < w + h; i += 14) {
    g.fillStyle = '#e8c23a'; g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); g.lineTo(x + i + h + 7, y); g.lineTo(x + i + 7, y + h); g.fill();
    g.fillStyle = '#16180f'; g.beginPath(); g.moveTo(x + i + 7, y + h); g.lineTo(x + i + h + 7, y); g.lineTo(x + i + h + 14, y); g.lineTo(x + i + 14, y + h); g.fill();
  }
  g.restore();
}

export class Button {
  constructor(o) {
    Object.assign(this, { x: 0, y: 0, w: 160, h: 56, label: '', color: 'green', size: 24, font: FONT_TITLE, icon: null, enabled: true, visible: true, sub: null, sound: 'click', r: 12 }, o);
    this.hover = 0; this.press = 0; this.pressed = false; this.appear = 0; this.pulse = !!o.pulse;
  }
  contains(px, py) { return this.visible && px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h; }
  update(dt, mx, my) {
    const over = this.contains(mx, my);
    this.hover += ((over ? 1 : 0) - this.hover) * Math.min(1, dt * 12);
    this.press += ((this.pressed ? 1 : 0) - this.press) * Math.min(1, dt * 20);
    this.appear = Math.min(1, this.appear + dt * 3);
  }
  draw(g, t = 0) {
    if (!this.visible) return;
    const { x, y, w, h } = this;
    const s = (1 + this.hover * 0.04 - this.press * 0.06) * (this.appear < 1 ? easeOutBack(this.appear) : 1) * (this.pulse ? 1 + Math.sin(t * 4) * 0.025 : 1);
    g.save();
    g.translate(x + w / 2, y + h / 2); g.scale(s, s); g.translate(-w / 2, -h / 2);
    const c = COLORS[this.enabled ? this.color : 'steel'];
    // drop shadow + base
    g.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(g, 1, 5, w, h, this.r); g.fill();
    roundRect(g, 0, 0, w, h, this.r); g.fillStyle = shade(c[1], -0.45); g.fill();
    roundRect(g, 0, 0, w, h - 4, this.r);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, shade(c[0], 0.25)); gr.addColorStop(0.48, c[0]); gr.addColorStop(0.52, c[1]); gr.addColorStop(1, shade(c[1], -0.2));
    g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 2.5; roundRect(g, 0, 0, w, h, this.r); g.stroke();
    // gloss
    g.save(); roundRect(g, 3, 3, w - 6, (h - 4) * 0.45, this.r - 3); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fill(); g.restore();
    if (this.hover > 0.01) { roundRect(g, 0, 0, w, h - 4, this.r); g.fillStyle = `rgba(255,255,255,${this.hover * 0.08})`; g.fill(); }
    let lx = w / 2;
    if (this.icon && ASSETS.icons && ASSETS.icons[this.icon]) {
      const is = Math.min(h * 0.62, 36);
      const tw = this.label ? (g.font = `${this.size}px ${this.font}`, g.measureText(this.label).width) : 0;
      const total = is + (this.label ? 8 + tw : 0);
      const ix = w / 2 - total / 2;
      g.drawImage(ASSETS.icons[this.icon], ix, (h - 4) / 2 - is / 2, is, is);
      lx = ix + is + 8 + tw / 2;
    }
    if (this.label) txt(g, this.label, lx, (h - 4) / 2 + (this.sub ? -7 : 1), this.size, { font: this.font, color: this.enabled ? '#fffbe8' : '#c9ccc8' });
    if (this.sub) txt(g, this.sub, w / 2, (h - 4) / 2 + 14, 13, { color: '#fff2c0' });
    g.restore();
  }
}

export function currencyPill(g, x, y, w, icon, value, color = '#f4ecd0') {
  panel(g, x, y, w, 34, { r: 17, top: '#2a2f22', bottom: '#14170f', rivets: false });
  if (ASSETS.icons && ASSETS.icons[icon]) g.drawImage(ASSETS.icons[icon], x - 6, y - 4, 42, 42);
  txt(g, String(value), x + w / 2 + 12, y + 17, 17, { color });
}

// Simple slider widget
export class Slider {
  constructor(o) { Object.assign(this, { x: 0, y: 0, w: 300, value: 0.5, label: '', onChange: null }, o); this.drag = false; }
  contains(px, py) { return px >= this.x - 12 && px <= this.x + this.w + 12 && py >= this.y - 20 && py <= this.y + 20; }
  set(px) { this.value = Math.max(0, Math.min(1, (px - this.x) / this.w)); this.onChange && this.onChange(this.value); }
  draw(g) {
    txt(g, this.label, this.x, this.y - 22, 16, { align: 'left' });
    txt(g, Math.round(this.value * 100) + '%', this.x + this.w, this.y - 22, 15, { align: 'right', color: '#d9b25a' });
    roundRect(g, this.x, this.y - 6, this.w, 12, 6); g.fillStyle = '#0d0f0a'; g.fill(); g.strokeStyle = '#3a3f2a'; g.lineWidth = 1.5; g.stroke();
    roundRect(g, this.x + 2, this.y - 4, Math.max(8, (this.w - 4) * this.value), 8, 4);
    const gr = g.createLinearGradient(0, this.y - 4, 0, this.y + 4); gr.addColorStop(0, '#ffd76a'); gr.addColorStop(1, '#a8781a'); g.fillStyle = gr; g.fill();
    const kx = this.x + this.w * this.value;
    ellipse(g, kx, this.y, 13, 13); g.fillStyle = '#1a1c14'; g.fill();
    ellipse(g, kx, this.y, 11, 11); const kg = g.createRadialGradient(kx - 3, this.y - 4, 1, kx, this.y, 12); kg.addColorStop(0, '#f4f4ee'); kg.addColorStop(1, '#7d868a'); g.fillStyle = kg; g.fill();
  }
}

export class Toggle {
  constructor(o) { Object.assign(this, { x: 0, y: 0, label: '', value: true, onChange: null, options: null }, o); }
  contains(px, py) { return px >= this.x + 220 && px <= this.x + 330 && py >= this.y - 20 && py <= this.y + 20; }
  click() {
    if (this.options) { const i = this.options.indexOf(this.value); this.value = this.options[(i + 1) % this.options.length]; }
    else this.value = !this.value;
    this.onChange && this.onChange(this.value); audio.play('click');
  }
  draw(g) {
    txt(g, this.label, this.x, this.y, 16, { align: 'left' });
    const on = this.options ? true : this.value;
    roundRect(g, this.x + 230, this.y - 15, 96, 30, 15);
    const gr = g.createLinearGradient(0, this.y - 15, 0, this.y + 15);
    if (on) { gr.addColorStop(0, '#8fbf3a'); gr.addColorStop(1, '#3f6a12'); } else { gr.addColorStop(0, '#5a5f55'); gr.addColorStop(1, '#2a2e28'); }
    g.fillStyle = gr; g.fill(); g.strokeStyle = '#0b0d08'; g.lineWidth = 2; g.stroke();
    const label = this.options ? String(this.value).toUpperCase() : this.value ? 'ON' : 'OFF';
    txt(g, label, this.x + 278, this.y + 1, 14);
  }
}
