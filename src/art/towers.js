// Procedural tower art: cannon towers and the presidential HQ (angled top-down view).
import { makeCanvas, artRng, shade, ellipse, roundRect, radialLit, poly, litFill, rivet, ngon, ART_SCALE, rgba } from './paint.js';
import { pattern } from './textures.js';
import { TEAM_COLORS, DEPTH } from '../core/config.js';

// Creates a sprite canvas with an anchor point; draw callback receives a context whose origin is the anchor.
function sprite(w, h, ax, ay, draw) {
  const { c, g } = makeCanvas(w * ART_SCALE, h * ART_SCALE);
  g.scale(ART_SCALE, ART_SCALE);
  g.translate(ax, ay);
  g.lineJoin = 'round';
  draw(g);
  return { img: c, w, h, ax, ay };
}

function outline(g, w = 1.2, c = 'rgba(10,12,8,0.75)') { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }

// Tapered prism between a base polygon and top polygon (both clockwise, screen space).
function taperedPrism(g, base, top, col, pat, lightBias = 0) {
  const n = base.length;
  for (let i = 0; i < n; i++) {
    const a = base[i], b = base[(i + 1) % n], ta = top[i], tb = top[(i + 1) % n];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    const nx = ey, ny = -ex;
    if (ny <= 0.01) continue;
    const len = Math.hypot(nx, ny);
    const k = -(nx / len); // +1 facing left (lit), -1 facing right (shadow)
    const wallCol = shade(col, -0.12 + k * 0.16 + lightBias);
    g.beginPath(); g.moveTo(ta[0], ta[1]); g.lineTo(tb[0], tb[1]); g.lineTo(b[0], b[1]); g.lineTo(a[0], a[1]); g.closePath();
    const gr = g.createLinearGradient(0, Math.min(ta[1], tb[1]), 0, Math.max(a[1], b[1]));
    gr.addColorStop(0, shade(wallCol, 0.12)); gr.addColorStop(0.7, wallCol); gr.addColorStop(1, shade(wallCol, -0.35));
    g.fillStyle = gr; g.fill();
    if (pat) { g.save(); g.globalAlpha = 0.55; g.globalCompositeOperation = 'overlay'; g.fillStyle = pat; g.fill(); g.restore(); }
    outline(g, 1, 'rgba(15,15,10,0.55)');
  }
}

function topFace(g, top, col, pat) {
  poly(g, top);
  let y0 = Infinity, y1 = -Infinity; for (const p of top) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, shade(col, 0.22)); gr.addColorStop(1, shade(col, 0.02));
  g.fillStyle = gr; g.fill();
  if (pat) { g.save(); g.globalAlpha = 0.6; g.globalCompositeOperation = 'overlay'; g.fillStyle = pat; g.fill(); g.restore(); }
  outline(g, 1.2);
}

function sandbag(g, x, y, w, h, rot, rnd, col = '#a8956a') {
  ellipse(g, x, y, w, h, rot);
  radialLit(g, x, y, Math.max(w, h), shade(col, (rnd() - 0.5) * 0.15), 0.3, -0.45);
  g.strokeStyle = 'rgba(50,38,18,0.75)'; g.lineWidth = 0.8; g.stroke();
  g.strokeStyle = 'rgba(70,55,25,0.35)'; g.lineWidth = 0.5;
  g.beginPath(); g.moveTo(x - w * 0.5 * Math.cos(rot), y - w * 0.5 * Math.sin(rot)); g.lineTo(x + w * 0.5 * Math.cos(rot), y + w * 0.5 * Math.sin(rot)); g.stroke();
}

// Sandbags following an elliptical arc (angles in radians, screen-squashed ellipse)
function sandbagArc(g, cx, cy, rx, ry, a0, a1, count, rnd, layers = 2, lift = 4) {
  for (let L = 0; L < layers; L++) {
    for (let i = 0; i < count; i++) {
      const a = a0 + ((i + (L % 2) * 0.5) / count) * (a1 - a0);
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry - L * lift;
      sandbag(g, x, y, 6.2, 3.6, Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx), rnd);
    }
  }
}

function stains(g, x0, y0, w, h, rnd, n = 10) {
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * w, len = h * (0.3 + rnd() * 0.6);
    const gr = g.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, 'rgba(30,26,18,0)'); gr.addColorStop(1, 'rgba(30,26,18,0.25)');
    g.fillStyle = gr; g.fillRect(x, y0 + h - len, 1 + rnd() * 2.5, len);
  }
}

function emblem(g, x, y, r, team) {
  const tc = TEAM_COLORS[team];
  // shield
  g.beginPath(); g.moveTo(x - r, y - r * 0.9); g.lineTo(x + r, y - r * 0.9); g.lineTo(x + r, y + r * 0.1); g.quadraticCurveTo(x + r * 0.9, y + r * 0.8, x, y + r * 1.15); g.quadraticCurveTo(x - r * 0.9, y + r * 0.8, x - r, y + r * 0.1); g.closePath();
  litFill(g, x - r, y - r, x + r, y + r, tc.main, 0.3, -0.35); outline(g, 1, '#1a1a12');
  g.strokeStyle = '#d9b25a'; g.lineWidth = 1; g.stroke();
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.25 : r * 0.6; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fillStyle = '#f4ecd0'; g.fill();
}

// ---------------- cannon tower ----------------
export function buildCannonTower(team, biome) {
  const rnd = artRng(500 + team);
  const W = 150, H = 160, AX = 75, AY = 112;
  const concrete = '#8a877d';
  const tc = TEAM_COLORS[team];
  const camoCol = team === 0 ? ['#4b5a2a', '#6b7436'] : ['#9a8a60', '#7a6a45'];

  const body = sprite(W, H, AX, AY, (g) => {
    const cp = pattern(g, 'concrete', biome, 0.5);
    // ground pad
    const pad = ngon(0, 0, 64, 64 * DEPTH, 8, Math.PI / 8);
    poly(g, pad); g.fillStyle = 'rgba(0,0,0,0.25)'; g.save(); g.translate(4, 5); g.fill(); g.restore();
    poly(g, pad); litFill(g, -60, -40, -20, 40, '#77746a', 0.15, -0.2); g.save(); g.globalAlpha = 0.6; g.globalCompositeOperation = 'overlay'; g.fillStyle = cp; g.fill(); g.restore(); outline(g, 1.2);
    // hazard edge on pad front
    g.save(); poly(g, pad); g.clip();
    g.strokeStyle = 'rgba(30,25,10,0.5)'; g.lineWidth = 3;
    const inner = ngon(0, 0, 58, 58 * DEPTH, 8, Math.PI / 8); poly(g, inner); g.stroke();
    g.restore();
    // tower walls
    const Ht = 50;
    const base = ngon(0, 0, 50, 50 * DEPTH, 8, Math.PI / 8);
    const top = ngon(0, -Ht, 42, 42 * DEPTH, 8, Math.PI / 8);
    taperedPrism(g, base, top, concrete, cp);
    // front wall details: team stripe, windows, door
    g.save();
    g.beginPath(); for (let i = 0; i < 8; i++) { const p = base[i], q = top[i]; if (i === 0) g.moveTo(p[0], p[1]); } g.restore();
    // horizontal team band
    for (let i = 0; i < 8; i++) {
      const a = base[i], b = base[(i + 1) % 8], ta = top[i], tb = top[(i + 1) % 8];
      if (b[0] - a[0] >= -0.01 && -(b[0] - a[0]) <= 0.01) continue;
      const ny = -(b[0] - a[0]);
      if (ny <= 0.01) continue;
      const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const p1 = lerp(ta, a, 0.18), p2 = lerp(tb, b, 0.18), p3 = lerp(tb, b, 0.3), p4 = lerp(ta, a, 0.3);
      poly(g, [p1, p2, p3, p4]); g.fillStyle = tc.main; g.fill(); g.fillStyle = 'rgba(0,0,0,0.15)'; g.fill();
      // slit window
      const c1 = lerp(lerp(ta, tb, 0.3), lerp(a, b, 0.3), 0.45), c2 = lerp(lerp(ta, tb, 0.7), lerp(a, b, 0.7), 0.45);
      g.strokeStyle = '#141612'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); g.stroke();
      g.strokeStyle = 'rgba(255,200,90,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(c1[0], c1[1] + 0.6); g.lineTo(c2[0], c2[1] + 0.6); g.stroke();
    }
    stains(g, -45, -Ht + 14, 90, 40, rnd, 14);
    // steel door on front face
    roundRect(g, -9, -24, 18, 26, 2); litFill(g, -9, -24, 9, 2, '#4d5356', 0.25, -0.4); outline(g, 1);
    g.fillStyle = '#2a2e30'; g.fillRect(-7, -12, 14, 1.2);
    for (const s of [-1, 1]) for (const yy of [-20, -4]) rivet(g, s * 6.5, yy, 0.9);
    // hazard stripes above door
    g.save(); roundRect(g, -11, -29, 22, 4, 0.5); g.clip();
    for (let x = -14; x < 14; x += 4) { g.fillStyle = '#e8c23a'; poly(g, [[x, -29], [x + 2, -29], [x + 4, -25], [x + 2, -25]]); g.fill(); g.fillStyle = '#1a1a14'; poly(g, [[x + 2, -29], [x + 4, -29], [x + 6, -25], [x + 4, -25]]); g.fill(); }
    g.restore();
    // camo netting draped on left side
    g.save(); poly(g, top.concat([]).map((p) => p)); g.restore();
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * (0.55 + rnd() * 0.45), r = 40 + rnd() * 6;
      const x = Math.cos(a) * r, y = -Ht * (0.25 + rnd() * 0.6) + Math.sin(a) * r * DEPTH * 0.5;
      ellipse(g, x, y, 3 + rnd() * 3, 2 + rnd() * 2, rnd()); g.fillStyle = rgba(camoCol[i % 2], 0.85); g.fill();
    }
    // top surface
    topFace(g, top, shade(concrete, 0.02), cp);
    // inner floor
    const inner2 = ngon(0, -Ht, 33, 33 * DEPTH, 8, Math.PI / 8);
    poly(g, inner2); litFill(g, -30, -Ht - 20, 30, -Ht + 20, '#5d5b54', -0.05, -0.25); outline(g, 0.8);
    // parapet sandbags (back half)
    sandbagArc(g, 0, -Ht, 37, 37 * DEPTH, Math.PI * 1.02, Math.PI * 1.98, 9, rnd, 2, 3.5);
    // turret ring
    ellipse(g, 0, -Ht, 18, 18 * DEPTH); litFill(g, -18, -Ht - 14, 18, -Ht + 14, '#5e6669', 0.3, -0.4); outline(g, 1);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; rivet(g, Math.cos(a) * 15.5, -Ht + Math.sin(a) * 15.5 * DEPTH, 0.9); }
    // team banner hanging off the front
    const bx = 22, by = -Ht + 22;
    g.beginPath(); g.moveTo(bx - 7, by - 12); g.lineTo(bx + 7, by - 12); g.lineTo(bx + 7, by + 8); g.lineTo(bx, by + 4); g.lineTo(bx - 7, by + 8); g.closePath();
    litFill(g, bx - 7, by - 12, bx + 7, by + 8, tc.main, 0.25, -0.35); outline(g, 0.8);
    g.fillStyle = '#f4ecd0'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? 1.6 : 3.8; g.lineTo(bx + Math.cos(a) * rr, by - 4 + Math.sin(a) * rr); } g.fill();
  });

  // front parapet drawn over the gun
  const front = sprite(W, H, AX, AY, (g) => {
    sandbagArc(g, 0, -50, 38, 38 * DEPTH, Math.PI * 0.02, Math.PI * 0.98, 10, artRng(61 + team), 2, 3.5);
  });

  // rotating gun (top-down; rotated + squashed at draw time). Faces +x.
  const gun = sprite(90, 50, 45, 25, (g) => {
    for (const s of [-1, 1]) {
      roundRect(g, 4, s * 4.5 - 2.6, 34, 5.2, 2.2);
      const gr = g.createLinearGradient(0, s * 4.5 - 2.6, 0, s * 4.5 + 2.6); gr.addColorStop(0, '#7b8386'); gr.addColorStop(0.5, '#4a5154'); gr.addColorStop(1, '#25292b');
      g.fillStyle = gr; g.fill(); outline(g, 0.9);
      roundRect(g, 34, s * 4.5 - 3.2, 6, 6.4, 1.2); g.fillStyle = '#26292a'; g.fill(); outline(g, 0.7);
    }
    roundRect(g, -14, -13, 26, 26, 5); litFill(g, -14, -13, 12, 13, team === 0 ? '#56653a' : '#9a8a62', 0.3, -0.4); outline(g, 1.2);
    roundRect(g, -10, -9, 12, 18, 3); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fill();
    ellipse(g, -4, 0, 4, 4); radialLit(g, -4, 0, 4, '#3b4144', 0.4, -0.4); outline(g, 0.7);
    g.fillStyle = tc.main; g.fillRect(-13, -12, 3, 24);
    for (const s of [-1, 1]) { rivet(g, 8, s * 10, 1); rivet(g, -10, s * 10, 1); }
  });

  const rubble = sprite(W, H, AX, AY, (g) => drawRubble(g, team, biome, 50, 52, artRng(808 + team)));
  return { body, front, gun, rubble, height: 50 };
}

function drawRubble(g, team, biome, r, Ht, rnd) {
  const cp = pattern(g, 'concrete', biome, 0.5);
  const pad = ngon(0, 0, r + 14, (r + 14) * DEPTH, 8, Math.PI / 8);
  poly(g, pad); litFill(g, -60, -40, -20, 40, '#5f5c54', 0.05, -0.3); outline(g, 1);
  // scorch
  const gr = g.createRadialGradient(0, -4, 4, 0, -4, r * 1.2);
  gr.addColorStop(0, 'rgba(10,8,6,0.85)'); gr.addColorStop(1, 'rgba(10,8,6,0)');
  g.fillStyle = gr; ellipse(g, 0, -4, r * 1.2, r * 0.9); g.fill();
  // broken wall stumps
  const base = ngon(0, 0, r, r * DEPTH, 8, Math.PI / 8);
  const top = base.map(([x, y], i) => [x * 0.92, y - (8 + rnd() * 14) * (i % 2 ? 1 : 0.6)]);
  taperedPrism(g, base, top, '#6a675f', cp, -0.1);
  topFace(g, top, '#55524b', cp);
  // debris blocks
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r * 1.1;
    const x = Math.cos(a) * d, y = Math.sin(a) * d * DEPTH - rnd() * 10;
    const s = 3 + rnd() * 7;
    g.save(); g.translate(x, y); g.rotate(rnd() * 3);
    roundRect(g, -s / 2, -s / 3, s, s * 0.66, 1); litFill(g, -s / 2, -s / 2, s / 2, s / 2, rnd() < 0.2 ? TEAM_COLORS[team].dark : '#7d7a70', 0.2, -0.45); outline(g, 0.7);
    g.restore();
  }
  // twisted rebar
  g.strokeStyle = '#4a3020'; g.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { const x = (rnd() - 0.5) * r, y = -rnd() * 14; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - 8, x + (rnd() - 0.5) * 10, y - 12); g.stroke(); }
}

// ---------------- president HQ ----------------
export function buildKingTower(team, biome) {
  const rnd = artRng(900 + team);
  const W = 200, H = 210, AX = 100, AY = 140;
  const concrete = '#86837a';
  const tc = TEAM_COLORS[team];
  const Ht = 62;
  const hw = 70, hd = 70 * DEPTH;
  const chamfer = 18;
  const rectPts = (w, d, c, yOff = 0) => [[-w + c, -d + yOff], [w - c, -d + yOff], [w, -d + c * DEPTH + yOff], [w, d - c * DEPTH + yOff], [w - c, d + yOff], [-w + c, d + yOff], [-w, d - c * DEPTH + yOff], [-w, -d + c * DEPTH + yOff]];

  const body = sprite(W, H, AX, AY, (g) => {
    const cp = pattern(g, 'concrete', biome, 0.5);
    // pad
    const pad = rectPts(90, 90 * DEPTH, 24);
    poly(g, pad); g.save(); g.translate(5, 6); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fill(); g.restore();
    poly(g, pad); litFill(g, -90, -60, -30, 60, '#6f6c63', 0.15, -0.25); g.save(); g.globalAlpha = 0.6; g.globalCompositeOperation = 'overlay'; g.fillStyle = cp; g.fill(); g.restore(); outline(g, 1.2);
    // pad markings
    g.strokeStyle = 'rgba(230,200,80,0.55)'; g.lineWidth = 2; g.setLineDash([6, 5]);
    poly(g, rectPts(82, 82 * DEPTH, 20)); g.stroke(); g.setLineDash([]);
    // building
    const base = rectPts(hw, hd, chamfer);
    const top = rectPts(hw - 6, hd - 5, chamfer - 3, -Ht);
    taperedPrism(g, base, top, concrete, cp);
    stains(g, -hw, -Ht + 16, hw * 2, Ht - 6, rnd, 22);
    // horizontal steel band and team stripe on the front faces
    g.fillStyle = tc.main;
    g.beginPath(); g.moveTo(-hw + chamfer - 2, hd - Ht * 0.68); g.lineTo(hw - chamfer + 2, hd - Ht * 0.68); g.lineTo(hw - chamfer + 2, hd - Ht * 0.6); g.lineTo(-hw + chamfer - 2, hd - Ht * 0.6); g.fill();
    // windows
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const x = s * (24 + k * 18), y = hd - Ht * 0.45;
      roundRect(g, x - 6, y - 3, 12, 6, 1); g.fillStyle = '#121410'; g.fill(); outline(g, 0.6);
      g.fillStyle = 'rgba(255,190,90,0.45)'; g.fillRect(x - 5, y - 2, 10, 1.4);
      g.fillStyle = '#3a3f40'; for (let b = -4; b <= 4; b += 2.6) g.fillRect(x + b, y - 3, 0.8, 6);
    }
    // blast door
    const dw = 26, dh = 30, dy = hd - 2;
    roundRect(g, -dw / 2 - 4, dy - dh - 5, dw + 8, dh + 5, 2); g.fillStyle = '#3e4244'; g.fill(); outline(g, 1);
    g.save(); roundRect(g, -dw / 2 - 4, dy - dh - 5, dw + 8, 5, 1); g.clip();
    for (let x = -24; x < 24; x += 5) { g.fillStyle = '#e8c23a'; poly(g, [[x, dy - dh - 5], [x + 2.5, dy - dh - 5], [x + 5, dy - dh], [x + 2.5, dy - dh]]); g.fill(); }
    g.restore();
    roundRect(g, -dw / 2, dy - dh, dw, dh, 1.5); litFill(g, -dw / 2, dy - dh, dw / 2, dy, '#5b6266', 0.25, -0.4); outline(g, 1);
    g.strokeStyle = '#2b2f31'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, dy - dh); g.lineTo(0, dy); g.stroke();
    for (let yy = dy - dh + 4; yy < dy; yy += 6) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-dw / 2 + 1, yy, dw - 2, 0.8); }
    ellipse(g, 0, dy - dh / 2, 4.5, 4.5); radialLit(g, 0, dy - dh / 2, 4.5, '#8a9296', 0.5, -0.4); outline(g, 0.7);
    // emblem over door
    emblem(g, 0, hd - Ht * 0.82, 7.5, team);
    // roof
    topFace(g, top, shade(concrete, 0.04), cp);
    const roofIn = rectPts(hw - 14, hd - 12, chamfer - 8, -Ht);
    poly(g, roofIn); litFill(g, -60, -Ht - 40, 60, -Ht + 40, '#5f5d56', -0.02, -0.22); outline(g, 0.8);
    // helipad-like roof marking
    g.strokeStyle = 'rgba(240,230,200,0.25)'; g.lineWidth = 2; ellipse(g, 0, -Ht - 4, 34, 34 * DEPTH); g.stroke();
    // back parapet sandbags
    for (let i = 0; i < 13; i++) sandbag(g, -hw + 16 + i * ((hw * 2 - 32) / 12), -Ht - hd + 9, 6.2, 3.6, 0, rnd);
    for (let i = 0; i < 12; i++) sandbag(g, -hw + 19 + i * ((hw * 2 - 38) / 11), -Ht - hd + 6, 6.2, 3.6, 0, rnd);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) sandbag(g, s * (hw - 10), -Ht - hd + 16 + i * 9, 3.6, 5.6, 0, rnd);
    // ammo crates and comms gear on roof
    for (const [x, y] of [[-48, -Ht - 22], [-40, -Ht - 26]]) { roundRect(g, x - 6, y - 4, 12, 8, 1); litFill(g, x - 6, y - 4, x + 6, y + 4, '#5a5a32', 0.25, -0.4); outline(g, 0.7); g.fillStyle = '#c9a548'; g.fillRect(x - 3, y - 1, 6, 1.2); }
    roundRect(g, 38, -Ht - 30, 16, 10, 1.5); litFill(g, 38, -Ht - 30, 54, -Ht - 20, '#3a4040', 0.25, -0.4); outline(g, 0.7);
    for (let i = 0; i < 3; i++) { ellipse(g, 42 + i * 4, -Ht - 25, 1, 1); g.fillStyle = ['#4cff6a', '#ffcf3a', '#ff4a3d'][i]; g.fill(); }
    // antenna mast base
    ellipse(g, 52, -Ht - 8, 3, 2); g.fillStyle = '#222'; g.fill();
    // gun mount (back center)
    ellipse(g, 0, -Ht - 18, 16, 16 * DEPTH); litFill(g, -16, -Ht - 30, 16, -Ht - 6, '#5e6669', 0.3, -0.4); outline(g, 1);
    // president's podium
    roundRect(g, -13, -Ht + 2, 26, 10, 2); litFill(g, -13, -Ht + 2, 13, -Ht + 12, '#4a3a2a', 0.2, -0.35); outline(g, 0.8);
  });

  const front = sprite(W, H, AX, AY, (g) => {
    const r2 = artRng(77 + team);
    for (let L = 0; L < 2; L++) for (let i = 0; i < 13; i++) {
      const x = -hw + 16 + (i + (L % 2) * 0.5) * ((hw * 2 - 32) / 12.5);
      sandbag(g, x, -Ht + hd - 8 - L * 3.6, 6.4, 3.8, 0, r2);
    }
    // front corner posts with flags handled at runtime
    for (const s of [-1, 1]) { roundRect(g, s * (hw - 12) - 4, -Ht + hd - 18, 8, 12, 1.5); litFill(g, s * (hw - 12) - 4, -Ht + hd - 18, s * (hw - 12) + 4, -Ht + hd - 6, concrete, 0.2, -0.3); outline(g, 0.8); }
  });

  const gun = sprite(110, 60, 55, 30, (g) => {
    // heavy twin autocannon, faces +x
    for (const s of [-1, 1]) {
      roundRect(g, 6, s * 6 - 3.2, 42, 6.4, 2.8);
      const gr = g.createLinearGradient(0, s * 6 - 3.2, 0, s * 6 + 3.2); gr.addColorStop(0, '#8a9296'); gr.addColorStop(0.5, '#4f575a'); gr.addColorStop(1, '#22272a');
      g.fillStyle = gr; g.fill(); outline(g, 1);
      for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(16 + k * 5, s * 6 - 3, 1.4, 6); }
      roundRect(g, 44, s * 6 - 4, 8, 8, 1.5); g.fillStyle = '#25292b'; g.fill(); outline(g, 0.8);
    }
    roundRect(g, -18, -16, 32, 32, 7); litFill(g, -18, -16, 14, 16, team === 0 ? '#56653a' : '#9a8a62', 0.32, -0.4); outline(g, 1.3);
    roundRect(g, -14, -12, 14, 24, 3); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fill();
    ellipse(g, 2, 0, 5, 5); radialLit(g, 2, 0, 5, '#3b4144', 0.4, -0.4); outline(g, 0.7);
    g.fillStyle = tc.main; g.fillRect(-17, -15, 3.5, 30);
    emblem(g, -7, 0, 4.4, team);
  });

  const rubble = sprite(W, H, AX, AY, (g) => drawRubble(g, team, biome, 68, 60, artRng(1808 + team)));
  return { body, front, gun, rubble, height: Ht, hw, hd };
}

export function buildRadarDish() {
  return sprite(30, 30, 15, 15, (g) => {
    ellipse(g, 0, 0, 11, 4.5); litFill(g, -11, -4.5, 11, 4.5, '#c9ced0', 0.3, -0.45); outline(g, 0.9);
    ellipse(g, 0, 0, 8, 3); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fill();
    g.strokeStyle = '#333'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -7); g.stroke();
    ellipse(g, 0, -7, 1.4, 1.4); g.fillStyle = '#222'; g.fill();
  });
}
