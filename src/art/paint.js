// Low-level painting helpers shared by every procedural art generator.

export const ART_SCALE = 2; // prerendered sprites are drawn at 2x logical resolution

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d');
  return { c, g };
}

// Seeded random for art so assets are identical on every load.
export function artRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
export function shade(hex, amt) {
  // amt in [-1, 1]; negative darkens, positive lightens
  const [r, g, b] = hexToRgb(hex);
  if (amt >= 0) return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  return rgbToHex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }

export function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function ellipse(g, x, y, rx, ry, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
}

export function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
}

// Fill current path with a vertical/linear gradient that fakes top-left lighting.
export function litFill(g, x0, y0, x1, y1, base, light = 0.25, dark = -0.35) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, shade(base, light));
  gr.addColorStop(0.55, base);
  gr.addColorStop(1, shade(base, dark));
  g.fillStyle = gr;
  g.fill();
}

export function radialLit(g, cx, cy, r, base, light = 0.35, dark = -0.45) {
  const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r * 1.05);
  gr.addColorStop(0, shade(base, light));
  gr.addColorStop(0.5, base);
  gr.addColorStop(1, shade(base, dark));
  g.fillStyle = gr;
  g.fill();
}

export function stroke(g, color, w) { g.strokeStyle = color; g.lineWidth = w; g.stroke(); }

// Camouflage blotches clipped to the current path.
export function camo(g, bounds, colors, rnd, count = 14, size = 0.22) {
  const { x, y, w, h } = bounds;
  g.save();
  g.clip();
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[i % colors.length];
    const cx = x + rnd() * w, cy = y + rnd() * h;
    const r = (0.4 + rnd() * 0.8) * size * Math.max(w, h);
    g.beginPath();
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = r * (0.55 + rnd() * 0.6);
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.8;
      if (k === 0) g.moveTo(px, py); else g.quadraticCurveTo(cx + Math.cos(a - 0.4) * rr * 1.2, cy + Math.sin(a - 0.4) * rr, px, py);
    }
    g.closePath();
    g.fill();
  }
  g.restore();
}

// Speckle noise inside current clip region (call within save/clip).
export function speckle(g, x, y, w, h, rnd, count, colors, size = 1) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[(rnd() * colors.length) | 0];
    const s = size * (0.5 + rnd());
    g.fillRect(x + rnd() * w, y + rnd() * h, s, s);
  }
}

// Create a solid-color silhouette of a canvas (for shadows and hit flashes).
export function silhouette(src, color) {
  const { c, g } = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

// Soft shadow under the current path by drawing with shadowBlur offset.
export function withShadow(g, color, blur, ox, oy, fn) {
  g.save();
  g.shadowColor = color;
  g.shadowBlur = blur;
  g.shadowOffsetX = ox;
  g.shadowOffsetY = oy;
  fn();
  g.restore();
}

export function rivet(g, x, y, r, base = '#8a9296') {
  ellipse(g, x, y, r, r);
  radialLit(g, x, y, r, base, 0.6, -0.5);
}

// Draws a vertical prism given a top polygon (in screen space) and wall height.
// Walls facing the viewer (downwards on screen) are drawn with directional shading.
export function prism(g, top, h, opts) {
  const { base, pattern = null, light = [-0.6, -0.8], edge = 'rgba(0,0,0,0.35)' } = opts;
  const n = top.length;
  // walls
  for (let i = 0; i < n; i++) {
    const a = top[i], b = top[(i + 1) % n];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    // outward normal for clockwise polygon (screen coords): (ey, -ex)
    const nx = ey, ny = -ex;
    if (ny <= 0.001) continue; // faces away from viewer
    const len = Math.hypot(nx, ny);
    const lit = -(nx / len) * light[0] * 0.6 + 0.0;
    const col = shade(base, -0.18 - (nx / len) * 0.22);
    g.beginPath();
    g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0], b[1] + h); g.lineTo(a[0], a[1] + h); g.closePath();
    const gr = g.createLinearGradient(0, Math.min(a[1], b[1]), 0, Math.max(a[1], b[1]) + h);
    gr.addColorStop(0, shade(col, 0.08 + lit * 0.1));
    gr.addColorStop(1, shade(col, -0.3));
    g.fillStyle = gr;
    g.fill();
    if (pattern) { g.save(); g.globalAlpha = 0.45; g.fillStyle = pattern; g.globalCompositeOperation = 'overlay'; g.fill(); g.restore(); }
    g.strokeStyle = edge; g.lineWidth = 1; g.stroke();
  }
  // top face
  poly(g, top);
  let minY = Infinity, maxY = -Infinity;
  for (const p of top) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  const gr = g.createLinearGradient(0, minY, 0, maxY);
  gr.addColorStop(0, shade(base, 0.18));
  gr.addColorStop(1, shade(base, -0.05));
  g.fillStyle = gr;
  g.fill();
  if (pattern) { g.save(); g.globalAlpha = 0.5; g.fillStyle = pattern; g.globalCompositeOperation = 'overlay'; g.fill(); g.restore(); }
  g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke();
}

// Regular polygon points (screen space) with vertical squash.
export function ngon(cx, cy, rx, ry, n, rot = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

export function text(g, str, x, y, { font, size, color = '#fff', align = 'center', baseline = 'middle', stroke: sc = null, strokeW = 0, shadow = null }) {
  g.font = `${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = baseline;
  if (shadow) { g.fillStyle = shadow; g.fillText(str, x, y + Math.max(1, size * 0.08)); }
  if (sc) { g.lineJoin = 'round'; g.strokeStyle = sc; g.lineWidth = strokeW; g.strokeText(str, x, y); }
  g.fillStyle = color;
  g.fillText(str, x, y);
}
