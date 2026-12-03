// Pooled particle system and visual effect spawners (explosions, smoke, tracers, sparks, debris).
import { makeCanvas, ART_SCALE, artRng } from '../art/paint.js';
import { fbmField } from '../art/textures.js';
import { vrand } from '../core/rng.js';

const MAX_PARTICLES = 1400;

// --- prerendered particle textures ---
function softCircle(size, stops) {
  const { c, g } = makeCanvas(size, size);
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [t, col] of stops) gr.addColorStop(t, col);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}

function smokePuff(size, seed, tint) {
  const { c, g } = makeCanvas(size, size);
  const f = fbmField(64, seed, { baseFreq: 3, octaves: 4, gain: 0.55 });
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x / size - 0.5) * 2, dy = (y / size - 0.5) * 2;
    const d = Math.sqrt(dx * dx + dy * dy);
    const n = f[((y * 64 / size) | 0) * 64 + ((x * 64 / size) | 0)];
    let a = Math.max(0, 1 - d * (1.1 + (0.5 - n) * 0.9));
    a = Math.pow(a, 1.2);
    const shadeV = 0.75 + (1 - dy) * 0.18 + (n - 0.5) * 0.4;
    const i = (y * size + x) * 4;
    img.data[i] = tint[0] * shadeV; img.data[i + 1] = tint[1] * shadeV; img.data[i + 2] = tint[2] * shadeV;
    img.data[i + 3] = a * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export class Effects {
  constructor() {
    this.tex = {
      fire: softCircle(64, [[0, 'rgba(255,255,220,1)'], [0.2, 'rgba(255,220,120,0.95)'], [0.5, 'rgba(255,120,30,0.6)'], [1, 'rgba(180,40,0,0)']]),
      glow: softCircle(64, [[0, 'rgba(255,240,200,1)'], [0.3, 'rgba(255,190,90,0.5)'], [1, 'rgba(255,120,40,0)']]),
      blue: softCircle(64, [[0, 'rgba(230,250,255,1)'], [0.3, 'rgba(120,200,255,0.6)'], [1, 'rgba(40,120,255,0)']]),
      green: softCircle(64, [[0, 'rgba(220,255,220,1)'], [0.35, 'rgba(110,255,140,0.55)'], [1, 'rgba(40,200,80,0)']]),
      dust: softCircle(48, [[0, 'rgba(200,180,140,0.7)'], [1, 'rgba(160,140,100,0)']]),
      shadow: softCircle(48, [[0, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']]),
      smoke: [smokePuff(64, 3, [120, 118, 112]), smokePuff(64, 9, [100, 98, 94]), smokePuff(64, 17, [140, 136, 128])],
      dark: [smokePuff(64, 23, [40, 38, 36]), smokePuff(64, 29, [55, 52, 48])],
    };
    this.p = [];
    for (let i = 0; i < MAX_PARTICLES; i++) this.p.push({ alive: false });
    this.decals = [];       // scorch marks on the ground
    this.rings = [];        // shockwave rings
    this.tracers = [];      // bullet tracers
    this.flashes = [];      // muzzle flashes / light flashes
    this.texts = [];        // floating texts
    this.quality = 1;
    this.cursor = 0;
  }

  spawn(o) {
    // Find a dead particle (ring-buffer search)
    for (let k = 0; k < MAX_PARTICLES; k++) {
      const i = (this.cursor + k) % MAX_PARTICLES;
      const p = this.p[i];
      if (!p.alive) {
        this.cursor = (i + 1) % MAX_PARTICLES;
        p.alive = true;
        p.x = o.x; p.y = o.y; p.z = o.z || 0;
        p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
        p.g = o.g || 0; p.drag = o.drag ?? 1.5;
        p.life = o.life || 1; p.t = 0;
        p.size = o.size || 8; p.grow = o.grow || 0;
        p.tex = o.tex; p.alpha = o.alpha ?? 1; p.add = !!o.add;
        p.rot = o.rot || 0; p.vr = o.vr || 0;
        p.kind = o.kind || 'sprite'; p.color = o.color || '#fff';
        p.fadeIn = o.fadeIn || 0;
        p.layer = o.layer || 0;  // 0 ground, 1 air/top
        return p;
      }
    }
    return null;
  }

  update(dt) {
    for (const p of this.p) {
      if (!p.alive) continue;
      p.t += dt;
      if (p.t >= p.life) { p.alive = false; continue; }
      const d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vy *= d; p.vz *= d;
      p.vz -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.z < 0 && p.g > 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; }
      p.size += p.grow * dt;
      p.rot += p.vr * dt;
    }
    this.decals = this.decals.filter((d) => (d.t += dt) < d.life);
    this.rings = this.rings.filter((r) => (r.t += dt) < r.life);
    this.tracers = this.tracers.filter((r) => (r.t += dt) < r.life);
    this.flashes = this.flashes.filter((r) => (r.t += dt) < r.life);
    this.texts = this.texts.filter((r) => (r.t += dt) < r.life);
  }

  // ---------- spawners (screen-space coordinates) ----------
  explosion(x, y, size = 1, opts = {}) {
    const q = this.quality;
    const n = Math.round((10 + 14 * size) * q);
    this.flashes.push({ x, y, r: 60 * size, t: 0, life: 0.18 + size * 0.06 });
    this.rings.push({ x, y, r0: 6 * size, r1: 52 * size, t: 0, life: 0.35 + size * 0.1, w: 4 * size });
    // fireball core
    for (let i = 0; i < n * 0.6; i++) {
      const a = vrand(0, Math.PI * 2), s = vrand(10, 70) * size;
      this.spawn({ x: x + vrand(-4, 4) * size, y: y + vrand(-3, 3) * size, z: vrand(0, 10) * size, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: vrand(10, 60) * size,
        life: vrand(0.25, 0.55) * (0.8 + size * 0.3), size: vrand(14, 26) * size, grow: 30 * size, tex: this.tex.fire, add: true, drag: 3, layer: 1 });
    }
    // smoke
    for (let i = 0; i < n * 0.7; i++) {
      const a = vrand(0, Math.PI * 2), s = vrand(6, 40) * size;
      this.spawn({ x: x + vrand(-6, 6) * size, y: y + vrand(-4, 4) * size, z: vrand(5, 20) * size, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vz: vrand(15, 45) * size,
        life: vrand(1.0, 2.2) * (0.7 + size * 0.3), size: vrand(14, 24) * size, grow: vrand(14, 26) * size, tex: this.tex.smoke[i % 3], alpha: 0.75, drag: 1.6, fadeIn: 0.12, layer: 1, vr: vrand(-1, 1) });
    }
    // sparks
    for (let i = 0; i < n * 0.8; i++) {
      const a = vrand(0, Math.PI * 2), s = vrand(60, 220) * Math.sqrt(size);
      this.spawn({ kind: 'spark', x, y, z: 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: vrand(40, 160), g: 260, drag: 1.2, life: vrand(0.3, 0.8), size: vrand(1, 2.2), color: i % 3 ? '#ffd27a' : '#fff4c8', layer: 1 });
    }
    // debris chunks
    if (opts.debris !== false) for (let i = 0; i < n * 0.4; i++) {
      const a = vrand(0, Math.PI * 2), s = vrand(30, 120) * Math.sqrt(size);
      this.spawn({ kind: 'chunk', x, y, z: 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: vrand(60, 180), g: 320, drag: 0.8, life: vrand(0.7, 1.4), size: vrand(1.5, 3.6) * Math.sqrt(size), color: opts.debrisColor || (i % 2 ? '#3a2f22' : '#5a4a36'), vr: vrand(-12, 12), layer: 1 });
    }
    // dust ring
    for (let i = 0; i < 10 * q * size; i++) {
      const a = (i / (10 * size)) * Math.PI * 2;
      this.spawn({ x: x + Math.cos(a) * 8 * size, y: y + Math.sin(a) * 6 * size, vx: Math.cos(a) * 60 * size, vy: Math.sin(a) * 40 * size, drag: 3, life: 0.9, size: 10 * size, grow: 20 * size, tex: this.tex.dust, alpha: 0.5 });
    }
    if (!opts.air) this.decals.push({ x, y, r: 16 * size, t: 0, life: 14, rot: vrand(0, 6) });
  }

  smallHit(x, y, color = '#ffd27a') {
    for (let i = 0; i < 4 * this.quality; i++) {
      const a = vrand(0, Math.PI * 2), s = vrand(30, 90);
      this.spawn({ kind: 'spark', x, y, z: 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, vz: vrand(20, 80), g: 240, life: vrand(0.15, 0.35), size: 1.2, color, layer: 1 });
    }
    this.spawn({ x, y, z: 6, life: 0.4, size: 5, grow: 18, tex: this.tex.dust, alpha: 0.6, layer: 1 });
  }

  muzzle(x, y, angle, size = 1, z = 0) {
    this.flashes.push({ x: x, y: y - z, r: 14 * size, t: 0, life: 0.06, angle, cone: true, size });
    if (size >= 1.4) for (let i = 0; i < 3; i++) {
      this.spawn({ x: x + Math.cos(angle) * 4, y: y + Math.sin(angle) * 3, z: z + 2, vx: Math.cos(angle) * 40 + vrand(-10, 10), vy: Math.sin(angle) * 30 + vrand(-10, 10), vz: 10,
        life: vrand(0.5, 0.9), size: 6 * size, grow: 14 * size, tex: this.tex.smoke[i % 3], alpha: 0.45, layer: 1 });
    }
  }

  tracer(x0, y0, x1, y1, color = '#ffe9a0', width = 1.4, life = 0.08) {
    this.tracers.push({ x0, y0, x1, y1, color, width, t: 0, life });
  }

  trailPuff(x, y, z, big = false) {
    this.spawn({ x, y, z, vx: vrand(-6, 6), vy: vrand(-6, 6), vz: 6, life: big ? vrand(0.9, 1.5) : vrand(0.4, 0.8), size: big ? 8 : 4, grow: big ? 16 : 10, tex: this.tex.smoke[(Math.random() * 3) | 0], alpha: big ? 0.6 : 0.5, layer: 1, drag: 2 });
    this.spawn({ x, y, z, life: 0.12, size: big ? 10 : 6, tex: this.tex.fire, add: true, layer: 1 });
  }

  smokeColumn(x, y, dark = true) {
    this.spawn({ x: x + vrand(-3, 3), y: y + vrand(-2, 2), z: vrand(0, 4), vx: vrand(4, 10), vy: vrand(-3, 3), vz: vrand(16, 26), drag: 0.4,
      life: vrand(2.5, 4), size: vrand(6, 10), grow: vrand(6, 10), tex: dark ? this.tex.dark[(Math.random() * 2) | 0] : this.tex.smoke[(Math.random() * 3) | 0], alpha: 0.5, fadeIn: 0.4, layer: 1, vr: vrand(-0.4, 0.4) });
  }

  fire(x, y, s = 1) {
    this.spawn({ x: x + vrand(-4, 4) * s, y: y + vrand(-2, 2) * s, z: 0, vz: vrand(14, 30) * s, vx: vrand(-3, 3), life: vrand(0.3, 0.6), size: vrand(6, 10) * s, grow: -6 * s, tex: this.tex.fire, add: true, drag: 1, layer: 1 });
  }

  flame(x, y, angle, z = 6) {
    for (let i = 0; i < 3; i++) {
      const a = angle + vrand(-0.22, 0.22), s = vrand(110, 170);
      this.spawn({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.75, vz: vrand(-5, 15), drag: 3.2, life: vrand(0.3, 0.5), size: vrand(5, 8), grow: 40, tex: this.tex.fire, add: true, layer: 1 });
    }
    if (Math.random() < 0.5) this.spawn({ x: x + Math.cos(angle) * 50, y: y + Math.sin(angle) * 38, z: 10, vz: 20, life: 1, size: 8, grow: 20, tex: this.tex.dark[0], alpha: 0.35, layer: 1 });
  }

  heal(x, y) {
    for (let i = 0; i < 6; i++) {
      const a = vrand(0, Math.PI * 2), r = vrand(0, 60);
      this.spawn({ kind: 'plus', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.75, z: 4, vz: vrand(20, 40), drag: 1, life: vrand(0.6, 1.0), size: vrand(2.5, 4), color: '#7dff8a', layer: 1 });
    }
    this.rings.push({ x, y, r0: 10, r1: 140 * 0.5 * 2, t: 0, life: 0.6, w: 2, color: 'rgba(120,255,140,' });
  }

  emp(x, y, r) {
    this.rings.push({ x, y, r0: 4, r1: r, t: 0, life: 0.45, w: 6, color: 'rgba(120,200,255,' });
    this.rings.push({ x, y, r0: 4, r1: r * 0.7, t: 0, life: 0.3, w: 3, color: 'rgba(220,240,255,' });
    this.flashes.push({ x, y, r: r * 0.9, t: 0, life: 0.2, color: 'blue' });
    for (let i = 0; i < 26 * this.quality; i++) {
      const a = vrand(0, Math.PI * 2), d = vrand(0, r);
      this.spawn({ kind: 'bolt', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.75, z: vrand(0, 20), life: vrand(0.15, 0.35), size: vrand(6, 14), rot: vrand(0, 6), color: '#bfe6ff', layer: 1 });
    }
  }

  dustPuff(x, y, s = 1) {
    for (let i = 0; i < 5; i++) {
      const a = vrand(0, Math.PI * 2);
      this.spawn({ x, y, vx: Math.cos(a) * 30 * s, vy: Math.sin(a) * 20 * s, drag: 3, life: vrand(0.5, 0.9), size: 6 * s, grow: 16 * s, tex: this.tex.dust, alpha: 0.55 });
    }
  }

  floatText(x, y, text, color = '#fff', size = 16) { this.texts.push({ x, y, text, color, size, t: 0, life: 1.1 }); }

  // ---------- drawing ----------
  drawDecals(g) {
    for (const d of this.decals) {
      const a = Math.min(1, (d.life - d.t) / 3) * 0.55;
      g.globalAlpha = a;
      g.drawImage(this.tex.shadow, d.x - d.r * 1.3, d.y - d.r, d.r * 2.6, d.r * 2);
    }
    g.globalAlpha = 1;
  }

  drawParticles(g, layer) {
    for (const p of this.p) {
      if (!p.alive || p.layer !== layer) continue;
      const k = p.t / p.life;
      let a = p.alpha * (1 - k);
      if (p.fadeIn && p.t < p.fadeIn) a *= p.t / p.fadeIn;
      if (a <= 0.01) continue;
      const x = p.x, y = p.y - p.z;
      if (p.kind === 'sprite') {
        g.globalAlpha = a;
        if (p.add) g.globalCompositeOperation = 'lighter';
        const s = Math.max(0.5, p.size);
        if (p.rot) { g.save(); g.translate(x, y); g.rotate(p.rot); g.drawImage(p.tex, -s / 2, -s / 2, s, s); g.restore(); }
        else g.drawImage(p.tex, x - s / 2, y - s / 2, s, s);
        if (p.add) g.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'spark') {
        g.globalAlpha = a;
        g.strokeStyle = p.color; g.lineWidth = p.size;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.03, y - p.vy * 0.03 + p.vz * 0.03); g.stroke();
      } else if (p.kind === 'chunk') {
        g.globalAlpha = Math.min(1, a * 2);
        g.fillStyle = p.color;
        g.save(); g.translate(x, y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore();
      } else if (p.kind === 'plus') {
        g.globalAlpha = a; g.fillStyle = p.color;
        const s = p.size; g.fillRect(x - s / 2, y - s * 1.5, s, s * 3); g.fillRect(x - s * 1.5, y - s / 2, s * 3, s);
      } else if (p.kind === 'bolt') {
        g.globalAlpha = a; g.strokeStyle = p.color; g.lineWidth = 1.5;
        g.beginPath(); let bx = x, by = y; g.moveTo(bx, by);
        for (let i = 0; i < 4; i++) { bx += Math.cos(p.rot + i) * p.size * 0.4; by += Math.sin(p.rot - i) * p.size * 0.4; g.lineTo(bx, by); }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  drawOverlays(g) {
    g.globalCompositeOperation = 'lighter';
    for (const t of this.tracers) {
      const a = 1 - t.t / t.life;
      const gr = g.createLinearGradient(t.x0, t.y0, t.x1, t.y1);
      gr.addColorStop(0, 'rgba(255,240,180,0)'); gr.addColorStop(1, t.color);
      g.globalAlpha = a; g.strokeStyle = gr; g.lineWidth = t.width;
      g.beginPath(); g.moveTo(t.x0, t.y0); g.lineTo(t.x1, t.y1); g.stroke();
    }
    for (const f of this.flashes) {
      const a = 1 - f.t / f.life;
      g.globalAlpha = a;
      if (f.cone) {
        g.save(); g.translate(f.x, f.y); g.rotate(f.angle);
        g.drawImage(this.tex.fire, -f.r * 0.3, -f.r * 0.45, f.r * 1.6, f.r * 0.9);
        g.drawImage(this.tex.glow, -f.r, -f.r, f.r * 2, f.r * 2);
        g.restore();
      } else {
        const tex = f.color === 'blue' ? this.tex.blue : this.tex.glow;
        g.drawImage(tex, f.x - f.r, f.y - f.r * 0.8, f.r * 2, f.r * 1.6);
      }
    }
    g.globalCompositeOperation = 'source-over';
    for (const r of this.rings) {
      const k = r.t / r.life;
      const rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - k, 2));
      g.globalAlpha = 1;
      g.strokeStyle = (r.color || 'rgba(255,240,210,') + (0.6 * (1 - k)) + ')';
      g.lineWidth = r.w * (1 - k) + 0.5;
      g.beginPath(); g.ellipse(r.x, r.y, rad, rad * 0.75, 0, 0, Math.PI * 2); g.stroke();
    }
    for (const t of this.texts) {
      const k = t.t / t.life;
      g.globalAlpha = Math.min(1, (1 - k) * 2);
      g.font = `${t.size}px Russo, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.strokeText(t.text, t.x, t.y - k * 30); g.fillStyle = t.color; g.fillText(t.text, t.x, t.y - k * 30);
    }
    g.globalAlpha = 1;
  }
}
