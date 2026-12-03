// Logo and UI icon art.
import { makeCanvas, ART_SCALE, ellipse, roundRect, radialLit, litFill, poly, shade } from './paint.js';
import { FONT_TITLE } from '../core/config.js';

export function buildLogo() {
  const W = 620, H = 300;
  const { c, g } = makeCanvas(W * ART_SCALE, H * ART_SCALE);
  g.scale(ART_SCALE, ART_SCALE);
  const cx = W / 2;
  // emblem: chevron shield with wings + star
  g.save();
  g.translate(cx, 140);
  // wings
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      const y = -40 + i * 13, len = 210 - i * 26;
      g.moveTo(s * 70, y);
      g.quadraticCurveTo(s * (70 + len * 0.6), y - 18 + i * 2, s * (70 + len), y - 6 + i * 4);
      g.quadraticCurveTo(s * (70 + len * 0.55), y + 10, s * 70, y + 12);
      g.closePath();
      const gr = g.createLinearGradient(0, y - 20, 0, y + 14);
      gr.addColorStop(0, '#f6df98'); gr.addColorStop(0.5, '#c8963c'); gr.addColorStop(1, '#6e4a14');
      g.fillStyle = gr; g.fill();
      g.strokeStyle = '#3a2608'; g.lineWidth = 2; g.stroke();
    }
  }
  // shield
  g.beginPath();
  g.moveTo(-78, -70); g.lineTo(78, -70); g.lineTo(78, 0); g.quadraticCurveTo(70, 60, 0, 92); g.quadraticCurveTo(-70, 60, -78, 0); g.closePath();
  g.fillStyle = '#1b1f15'; g.fill();
  g.lineWidth = 9; g.strokeStyle = '#2a2a1c'; g.stroke();
  g.lineWidth = 5; const sg = g.createLinearGradient(0, -70, 0, 92); sg.addColorStop(0, '#fbe7a6'); sg.addColorStop(0.5, '#c8963c'); sg.addColorStop(1, '#7a5418'); g.strokeStyle = sg; g.stroke();
  g.beginPath();
  g.moveTo(-68, -60); g.lineTo(68, -60); g.lineTo(68, 0); g.quadraticCurveTo(61, 52, 0, 80); g.quadraticCurveTo(-61, 52, -68, 0); g.closePath();
  const bg = g.createLinearGradient(0, -60, 0, 80); bg.addColorStop(0, '#5d6d34'); bg.addColorStop(1, '#2b3418');
  g.fillStyle = bg; g.fill();
  // crossed rifles
  for (const s of [-1, 1]) {
    g.save(); g.rotate(s * 0.75);
    roundRect(g, -6, -78, 12, 140, 4); litFill(g, -6, -78, 6, 62, '#3a3022', 0.25, -0.4); g.strokeStyle = '#120e08'; g.lineWidth = 2; g.stroke();
    roundRect(g, -3, -100, 6, 40, 2); g.fillStyle = '#25282a'; g.fill();
    roundRect(g, -8, 30, 16, 40, 5); litFill(g, -8, 30, 8, 70, '#5a4026', 0.25, -0.4); g.stroke();
    g.restore();
  }
  // star
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 18 : 44; g.lineTo(Math.cos(a) * r, -6 + Math.sin(a) * r); }
  g.closePath();
  const stg = g.createLinearGradient(0, -50, 0, 40); stg.addColorStop(0, '#fff6c8'); stg.addColorStop(0.5, '#e7b94e'); stg.addColorStop(1, '#8a5e18');
  g.fillStyle = stg; g.fill(); g.strokeStyle = '#3a2608'; g.lineWidth = 2.5; g.stroke();
  g.restore();

  // title text
  const drawWord = (word, y, size, fillStops, spacing = 0) => {
    g.font = `${size}px ${FONT_TITLE}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    // deep shadow
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillText(word, cx + 4, y + 8);
    g.strokeStyle = '#0d0f0a'; g.lineWidth = size * 0.2; g.strokeText(word, cx, y);
    g.strokeStyle = '#6e4a14'; g.lineWidth = size * 0.11; g.strokeText(word, cx, y);
    const gr = g.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
    for (const [t, col] of fillStops) gr.addColorStop(t, col);
    g.fillStyle = gr; g.fillText(word, cx, y);
    // top shine
    g.save();
    g.beginPath(); g.rect(0, y - size * 0.55, W, size * 0.45); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillText(word, cx, y);
    g.restore();
  };
  drawWord('CLASH', 160, 108, [[0, '#f4f4ee'], [0.45, '#c9ced0'], [0.55, '#8a9296'], [1, '#4e565a']]);
  drawWord('WAR', 250, 92, [[0, '#fff3c0'], [0.45, '#f0c35a'], [0.55, '#c8902c'], [1, '#7a4f12']]);
  // stencil-cut accent lines
  g.fillStyle = '#d9b25a';
  g.fillRect(cx - 220, 248, 110, 5); g.fillRect(cx + 110, 248, 110, 5);
  return { img: c, w: W, h: H };
}

function iconCanvas(size, draw) {
  const { c, g } = makeCanvas(size * ART_SCALE, size * ART_SCALE);
  g.scale(ART_SCALE, ART_SCALE);
  g.translate(size / 2, size / 2);
  g.lineJoin = 'round';
  draw(g, size / 2);
  return c;
}

export function buildIcons() {
  return {
    elixir: iconCanvas(48, (g, r) => {
      g.beginPath(); g.moveTo(0, -r * 0.92); g.bezierCurveTo(r * 0.3, -r * 0.4, r * 0.78, 0, r * 0.72, r * 0.32);
      g.arc(0, r * 0.3, r * 0.72, 0, Math.PI); g.bezierCurveTo(-r * 0.78, 0, -r * 0.3, -r * 0.4, 0, -r * 0.92); g.closePath();
      const gr = g.createRadialGradient(-r * 0.25, 0, 1, 0, r * 0.2, r);
      gr.addColorStop(0, '#ffb8ff'); gr.addColorStop(0.45, '#d63cff'); gr.addColorStop(1, '#5a0f86');
      g.fillStyle = gr; g.fill(); g.strokeStyle = '#2a0640'; g.lineWidth = 2.5; g.stroke();
      ellipse(g, -r * 0.25, r * 0.05, r * 0.14, r * 0.28, 0.4); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill();
    }),
    gold: iconCanvas(40, (g, r) => {
      ellipse(g, 0, 0, r * 0.9, r * 0.9); radialLit(g, 0, 0, r * 0.9, '#e8b84a', 0.5, -0.4); g.strokeStyle = '#6a4a10'; g.lineWidth = 2; g.stroke();
      ellipse(g, 0, 0, r * 0.62, r * 0.62); g.strokeStyle = 'rgba(120,80,10,0.6)'; g.lineWidth = 1.5; g.stroke();
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.18 : r * 0.42; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#fff1b0'; g.fill();
    }),
    gem: iconCanvas(40, (g, r) => {
      poly(g, [[0, -r * 0.85], [r * 0.8, -r * 0.2], [0, r * 0.9], [-r * 0.8, -r * 0.2]]);
      const gr = g.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, '#b8ffcf'); gr.addColorStop(0.5, '#2fd06a'); gr.addColorStop(1, '#0a5a28');
      g.fillStyle = gr; g.fill(); g.strokeStyle = '#063a18'; g.lineWidth = 2; g.stroke();
      poly(g, [[0, -r * 0.85], [r * 0.3, -r * 0.2], [0, r * 0.9], [-r * 0.3, -r * 0.2]]); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill();
    }),
    trophy: iconCanvas(44, (g, r) => {
      g.beginPath(); g.moveTo(-r * 0.6, -r * 0.75); g.lineTo(r * 0.6, -r * 0.75); g.quadraticCurveTo(r * 0.6, r * 0.2, 0, r * 0.3); g.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 0.6, -r * 0.75); g.closePath();
      litFill(g, -r, -r, r, r, '#e8b84a', 0.4, -0.4); g.strokeStyle = '#6a4a10'; g.lineWidth = 2; g.stroke();
      for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.62, -r * 0.4, r * 0.25, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, s < 0); g.strokeStyle = '#b88a2a'; g.lineWidth = 3; g.stroke(); }
      roundRect(g, -r * 0.12, r * 0.25, r * 0.24, r * 0.35, 1); g.fillStyle = '#b88a2a'; g.fill();
      roundRect(g, -r * 0.45, r * 0.58, r * 0.9, r * 0.28, 2); litFill(g, -r, r * 0.5, r, r, '#6a4a2a', 0.3, -0.4); g.strokeStyle = '#2a1a08'; g.lineWidth = 1.5; g.stroke();
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.12 : r * 0.28; g.lineTo(Math.cos(a) * rr, -r * 0.3 + Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#fff1b0'; g.fill();
    }),
    star: iconCanvas(48, (g, r) => {
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.42 : r * 0.95; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath();
      const gr = g.createLinearGradient(0, -r, 0, r); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.5, '#f0b93a'); gr.addColorStop(1, '#8a5e18');
      g.fillStyle = gr; g.fill(); g.strokeStyle = '#3a2608'; g.lineWidth = 2.5; g.stroke();
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.2 : r * 0.5; g.lineTo(Math.cos(a) * rr, -r * 0.05 + Math.sin(a) * rr); } g.closePath(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fill();
    }),
    starEmpty: iconCanvas(48, (g, r) => {
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.42 : r * 0.95; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath();
      g.fillStyle = 'rgba(30,30,25,0.7)'; g.fill(); g.strokeStyle = 'rgba(200,180,120,0.5)'; g.lineWidth = 2; g.stroke();
    }),
    lock: iconCanvas(36, (g, r) => {
      g.beginPath(); g.arc(0, -r * 0.2, r * 0.42, Math.PI, 0); g.strokeStyle = '#9aa2a6'; g.lineWidth = 4; g.stroke();
      roundRect(g, -r * 0.62, -r * 0.2, r * 1.24, r * 0.95, 3); litFill(g, -r, -r * 0.2, r, r, '#c9a548', 0.3, -0.4); g.strokeStyle = '#4a3410'; g.lineWidth = 1.5; g.stroke();
      ellipse(g, 0, r * 0.2, r * 0.12, r * 0.12); g.fillStyle = '#2a1a08'; g.fill();
    }),
    gear: iconCanvas(40, (g, r) => {
      g.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? r * 0.62 : r * 0.88; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); litFill(g, -r, -r, r, r, '#9aa2a6', 0.4, -0.4); g.strokeStyle = '#2a2e30'; g.lineWidth = 2; g.stroke();
      ellipse(g, 0, 0, r * 0.28, r * 0.28); g.fillStyle = '#2a2e30'; g.fill();
    }),
    crate: iconCanvas(64, (g, r) => {
      roundRect(g, -r * 0.8, -r * 0.55, r * 1.6, r * 1.2, 4); litFill(g, -r, -r, r, r, '#6b6436', 0.3, -0.4); g.strokeStyle = '#2a260e'; g.lineWidth = 2.5; g.stroke();
      roundRect(g, -r * 0.84, -r * 0.7, r * 1.68, r * 0.4, 3); litFill(g, -r, -r, r, -r * 0.3, '#857c44', 0.35, -0.3); g.stroke();
      g.fillStyle = '#c9a548'; g.fillRect(-r * 0.12, -r * 0.7, r * 0.24, r * 1.35);
      roundRect(g, -r * 0.2, -r * 0.2, r * 0.4, r * 0.3, 2); g.fillStyle = '#e8d070'; g.fill(); g.stroke();
      g.fillStyle = '#f4ecd0'; g.font = `${r * 0.4}px BlackOps, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', -r * 0.48, r * 0.25); g.fillText('★', r * 0.48, r * 0.25);
    }),
    sword: iconCanvas(40, (g, r) => {
      // crosshair
      g.strokeStyle = '#f4ecd0'; g.lineWidth = 3;
      ellipse(g, 0, 0, r * 0.6, r * 0.6); g.stroke();
      g.beginPath(); g.moveTo(0, -r * 0.9); g.lineTo(0, -r * 0.3); g.moveTo(0, r * 0.3); g.lineTo(0, r * 0.9); g.moveTo(-r * 0.9, 0); g.lineTo(-r * 0.3, 0); g.moveTo(r * 0.3, 0); g.lineTo(r * 0.9, 0); g.stroke();
      ellipse(g, 0, 0, r * 0.12, r * 0.12); g.fillStyle = '#ff4a3d'; g.fill();
    }),
  };
}
