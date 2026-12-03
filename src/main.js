// CLASH WAR bootstrap: canvas scaling, input routing, scene management and the main loop.
import { VIEW_W, VIEW_H, FONT_TITLE } from './core/config.js';
import { loadSave, getSave } from './core/save.js';
import { audio } from './core/audio.js';
import { generateAssets, ASSETS } from './art/assets.js';
import { txt } from './ui/widgets.js';
import { roundRect } from './art/paint.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
let scale = 1, dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  canvas.width = Math.floor(VIEW_W * scale * dpr);
  canvas.height = Math.floor(VIEW_H * scale * dpr);
}
window.addEventListener('resize', resize);
resize();

// ---------------- scene manager ----------------
export const game = {
  scene: null,
  next: null,
  trans: 0,        // transition progress
  transDir: 0,     // 1 closing, -1 opening
  mouse: { x: -1, y: -1, down: false },
  fps: 60,
  time: 0,
  goto(factory) {
    if (this.transDir === 1) return;
    this.next = factory;
    this.transDir = 1;
    audio.play('whoosh', { vol: 0.6 });
  },
  overlay: null,   // modal overlay scene (settings)
};

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * VIEW_W, y: ((e.clientY - r.top) / r.height) * VIEW_H };
}

const activePointers = new Set();
canvas.addEventListener('pointerdown', (e) => {
  audio.init();
  canvas.setPointerCapture(e.pointerId);
  activePointers.add(e.pointerId);
  if (activePointers.size > 1) return; // ignore multi-touch
  const p = toLogical(e);
  game.mouse.x = p.x; game.mouse.y = p.y; game.mouse.down = true;
  if (game.transDir !== 0) return;
  const target = game.overlay || game.scene;
  target && target.onDown && target.onDown(p.x, p.y);
});
canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  game.mouse.x = p.x; game.mouse.y = p.y;
  const target = game.overlay || game.scene;
  target && target.onMove && target.onMove(p.x, p.y);
});
const up = (e) => {
  activePointers.delete(e.pointerId);
  const p = toLogical(e);
  game.mouse.down = false;
  const target = game.overlay || game.scene;
  if (game.transDir === 0) target && target.onUp && target.onUp(p.x, p.y);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { const t = game.overlay || game.scene; t && t.onWheel && t.onWheel(e.deltaY); e.preventDefault(); }, { passive: false });
window.addEventListener('keydown', (e) => {
  audio.init();
  const t = game.overlay || game.scene;
  t && t.onKey && t.onKey(e.key);
  if (e.key === 'f' || e.key === 'F') getSave().settings.showFps = !getSave().settings.showFps;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.scene && game.scene.onBlur) game.scene.onBlur();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------- loading scene ----------------
class LoadingScene {
  constructor() { this.progress = 0; this.shown = 0; this.t = 0; this.done = false; }
  update(dt) { this.t += dt; this.shown += (this.progress - this.shown) * Math.min(1, dt * 8); }
  draw(g) {
    const gr = g.createLinearGradient(0, 0, 0, VIEW_H);
    gr.addColorStop(0, '#1c2214'); gr.addColorStop(1, '#090b07');
    g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H);
    // radar sweep
    const cx = VIEW_W / 2, cy = 520;
    g.save();
    g.strokeStyle = 'rgba(120,200,90,0.25)'; g.lineWidth = 2;
    for (let r = 60; r <= 220; r += 40) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(cx - 230, cy); g.lineTo(cx + 230, cy); g.moveTo(cx, cy - 230); g.lineTo(cx, cy + 230); g.stroke();
    const a = this.t * 2.2;
    const sweep = g.createConicGradient ? g.createConicGradient(a - 0.8, cx, cy) : null;
    if (sweep) {
      sweep.addColorStop(0, 'rgba(120,255,90,0)'); sweep.addColorStop(0.12, 'rgba(120,255,90,0.35)'); sweep.addColorStop(0.125, 'rgba(120,255,90,0)'); sweep.addColorStop(1, 'rgba(120,255,90,0)');
      g.fillStyle = sweep; g.beginPath(); g.arc(cx, cy, 220, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 6; i++) {
      const ba = i * 1.7 + 0.5, br = 70 + (i * 37) % 140;
      const vis = (Math.sin(a - ba) + 1) / 2;
      g.fillStyle = `rgba(160,255,120,${vis * 0.9})`; g.beginPath(); g.arc(cx + Math.cos(ba) * br, cy + Math.sin(ba) * br, 4, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    txt(g, 'CLASH WAR', VIEW_W / 2, 200, 84, { font: FONT_TITLE, color: '#e9d9a0' });
    txt(g, 'MOBILIZING FORCES', VIEW_W / 2, 830, 22, { color: '#b9c79a' });
    // progress bar
    const w = 460, x = (VIEW_W - w) / 2, y = 870;
    roundRect(g, x, y, w, 26, 13); g.fillStyle = '#0a0c08'; g.fill(); g.strokeStyle = '#5a5f3a'; g.lineWidth = 2; g.stroke();
    roundRect(g, x + 4, y + 4, Math.max(18, (w - 8) * this.shown), 18, 9);
    const pg = g.createLinearGradient(0, y, 0, y + 26); pg.addColorStop(0, '#ffd76a'); pg.addColorStop(1, '#a8781a'); g.fillStyle = pg; g.fill();
    txt(g, Math.round(this.shown * 100) + '%', VIEW_W / 2, y + 50, 18, { color: '#d9b25a' });
    const tips = ['Tip: Rocket Troopers deal bonus damage to armor.', 'Tip: Ground troops must cross at the bridges.', 'Tip: Damaging the HQ wakes up the President.', 'Tip: The last minute grants double elixir!', 'Tip: Lure tanks with a Sentry Turret.'];
    txt(g, tips[Math.floor(this.t / 2.5) % tips.length], VIEW_W / 2, 1180, 17, { color: '#9aa27a' });
  }
}

// ---------------- main loop ----------------
let last = performance.now();
let fpsAcc = 0, fpsFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  game.time += dt;
  fpsAcc += dt; fpsFrames++;
  if (fpsAcc >= 0.5) { game.fps = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }

  // transitions
  if (game.transDir === 1) {
    game.trans = Math.min(1, game.trans + dt * 3.2);
    if (game.trans >= 1) {
      game.scene && game.scene.exit && game.scene.exit();
      game.scene = game.next();
      game.next = null;
      game.transDir = -1;
      game.scene.enter && game.scene.enter();
    }
  } else if (game.transDir === -1) {
    game.trans = Math.max(0, game.trans - dt * 2.6);
    if (game.trans <= 0) game.transDir = 0;
  }

  if (game.scene) game.scene.update(dt);
  if (game.overlay) game.overlay.update(dt);

  g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  if (game.scene) game.scene.draw(g);
  if (game.overlay) game.overlay.draw(g);
  if (game.trans > 0) drawTransition(g, game.trans);
  if (getSave().settings.showFps) txt(g, `${Math.round(game.fps)} FPS`, VIEW_W - 8, VIEW_H - 14, 14, { align: 'right', color: '#9f9' });
}

function drawTransition(g, k) {
  // Military blast doors closing from top and bottom
  const e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1;
  const h = (VIEW_H / 2) * e;
  for (const [y0, dir] of [[0, 1], [VIEW_H, -1]]) {
    const y = dir > 0 ? h - VIEW_H / 2 : VIEW_H - h;
    const gr = g.createLinearGradient(0, y, 0, y + VIEW_H / 2);
    gr.addColorStop(0, '#2c3122'); gr.addColorStop(1, '#14170f');
    g.fillStyle = gr; g.fillRect(0, y, VIEW_W, VIEW_H / 2);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    for (let i = 1; i < 6; i++) g.fillRect(0, y + i * (VIEW_H / 12), VIEW_W, 2);
    // hazard edge
    const ey = dir > 0 ? y + VIEW_H / 2 - 18 : y;
    g.save(); g.beginPath(); g.rect(0, ey, VIEW_W, 18); g.clip();
    for (let x = -40; x < VIEW_W + 40; x += 28) {
      g.fillStyle = '#e8c23a'; g.beginPath(); g.moveTo(x, ey + 18); g.lineTo(x + 18, ey); g.lineTo(x + 32, ey); g.lineTo(x + 14, ey + 18); g.fill();
    }
    g.restore();
  }
  if (k > 0.85 && ASSETS.logo) {
    g.globalAlpha = (k - 0.85) / 0.15;
    const L = ASSETS.logo; const w = 300, h = w * L.h / L.w;
    g.drawImage(L.img, VIEW_W / 2 - w / 2, VIEW_H / 2 - h / 2, w, h);
    g.globalAlpha = 1;
  }
}

// ---------------- boot ----------------
async function boot() {
  loadSave();
  const loading = new LoadingScene();
  game.scene = loading;
  requestAnimationFrame(frame);
  try { await document.fonts.load('40px BlackOps'); await document.fonts.load('20px Russo'); } catch (e) { /* fonts optional */ }
  await generateAssets((p) => { loading.progress = p; });
  loading.progress = 1;
  const s = getSave();
  audio.setVolumes(s.settings.sfx, s.settings.music);
  const { MenuScene } = await import('./ui/scenes/menu.js');
  setTimeout(() => game.goto(() => new MenuScene()), 350);
  window.__CLASHWAR__ = { game, ASSETS };
}
boot();
