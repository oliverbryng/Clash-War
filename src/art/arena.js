// Battlefield generator: renders the static, layered arena background once per biome,
// plus bridge sprites and the positions of animated decorations (flags, smoke, grass).
import { makeCanvas, artRng, shade, ellipse, roundRect, radialLit, poly, litFill, rivet, camo, ART_SCALE, rgba } from './paint.js';
import { texture, pattern, BIOMES } from './textures.js';
import { VIEW_W, ARENA_Y, ARENA_W, ARENA_H, TILE_W, TILE_H, RIVER_TOP, RIVER_BOTTOM, BRIDGES, BRIDGE_HALF, TOWER_LAYOUT, DEPTH } from '../core/config.js';

const BG_H = ARENA_Y + ARENA_H * TILE_H; // background covers top margin + arena
const sx = (x) => x * TILE_W;
const sy = (y) => ARENA_Y + y * TILE_H;

function outline(g, w = 1, c = 'rgba(15,15,10,0.7)') { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }

function towerPositions() {
  const out = [];
  for (const t of TOWER_LAYOUT) { out.push({ ...t, y: t.y }); out.push({ ...t, y: ARENA_H - t.y }); }
  return out;
}

export function buildArena(biome = 'woodland') {
  const B = BIOMES[biome];
  const rnd = artRng(4242 + biome.length);
  const { c, g } = makeCanvas(VIEW_W * ART_SCALE, BG_H * ART_SCALE);
  g.scale(ART_SCALE, ART_SCALE);
  g.lineJoin = 'round';

  // ---- base terrain ----
  g.fillStyle = pattern(g, 'grass', biome, 0.5);
  g.fillRect(0, 0, VIEW_W, BG_H);
  // large-scale tonal variation to break up tiling
  const vary = makeCanvas(36, 54);
  const vr = artRng(99);
  for (let y = 0; y < 54; y++) for (let x = 0; x < 36; x++) {
    const v = vr();
    vary.g.fillStyle = v < 0.5 ? `rgba(0,0,0,${(0.5 - v) * 0.35})` : `rgba(255,250,210,${(v - 0.5) * 0.18})`;
    vary.g.fillRect(x, y, 1, 1);
  }
  g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = 0.9; g.drawImage(vary.c, 0, 0, VIEW_W, BG_H); g.restore();

  // subtle tile checker in the arena (aids deployment precision)
  g.fillStyle = B.tile;
  for (let ty = 0; ty < ARENA_H; ty++) for (let tx = 0; tx < ARENA_W; tx++) if ((tx + ty) % 2 === 0) g.fillRect(sx(tx), sy(ty), TILE_W, TILE_H);

  // ---- roads (dirt lanes) ----
  const towers = towerPositions();
  const lanePath = (x) => { g.beginPath(); g.moveTo(sx(x), sy(6.5)); g.lineTo(sx(x), sy(25.5)); };
  const kingRoad = (top) => {
    const ky = top ? 3 : 29, ty = top ? 6.5 : 25.5;
    g.beginPath();
    g.moveTo(sx(3.5), sy(ty));
    g.bezierCurveTo(sx(4.5), sy(ky + (top ? 0.5 : -0.5)), sx(6.5), sy(ky), sx(9), sy(ky));
    g.bezierCurveTo(sx(11.5), sy(ky), sx(13.5), sy(ky + (top ? 0.5 : -0.5)), sx(14.5), sy(ty));
  };
  const roads = () => { lanePath(3.5); lanePath(14.5); };
  const strokeRoads = (w, style, alpha = 1) => {
    g.save(); g.globalAlpha = alpha; g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = style;
    roads(); g.stroke(); kingRoad(true); g.stroke(); kingRoad(false); g.stroke();
    g.restore();
  };
  strokeRoads(70, 'rgba(30,22,10,0.25)');
  strokeRoads(62, pattern(g, 'dirt', biome, 0.5));
  strokeRoads(40, 'rgba(255,240,200,0.05)');
  // tire tracks
  g.save(); g.setLineDash([3, 3]);
  for (const off of [-14, -8, 8, 14]) {
    g.strokeStyle = 'rgba(40,28,14,0.35)'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(sx(3.5) + off, sy(6.5)); g.lineTo(sx(3.5) + off, sy(25.5)); g.stroke();
    g.beginPath(); g.moveTo(sx(14.5) + off, sy(6.5)); g.lineTo(sx(14.5) + off, sy(25.5)); g.stroke();
  }
  g.restore();
  // scattered gravel along road edges
  for (let i = 0; i < 500; i++) {
    const lane = rnd() < 0.5 ? 3.5 : 14.5;
    const x = sx(lane) + (rnd() < 0.5 ? -1 : 1) * (26 + rnd() * 10);
    const y = sy(6.5 + rnd() * 19);
    ellipse(g, x, y, 0.8 + rnd() * 1.6, 0.6 + rnd()); g.fillStyle = rnd() < 0.5 ? 'rgba(60,45,25,0.5)' : 'rgba(220,205,170,0.4)'; g.fill();
  }

  // ---- river ----
  const ry0 = sy(RIVER_TOP), ry1 = sy(RIVER_BOTTOM);
  // banks (mud)
  for (const [y, dir] of [[ry0, -1], [ry1, 1]]) {
    const gr = g.createLinearGradient(0, y + dir * 16, 0, y);
    gr.addColorStop(0, rgba(B.bank, 0)); gr.addColorStop(0.6, rgba(B.bank, 0.85)); gr.addColorStop(1, shade(B.bank, -0.35));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= VIEW_W; x += 12) g.lineTo(x, y + dir * (12 + Math.sin(x * 0.07) * 3 + rnd() * 4));
    g.lineTo(VIEW_W, y); g.closePath(); g.fill();
  }
  g.save();
  g.beginPath(); g.moveTo(0, ry0 + 2);
  for (let x = 0; x <= VIEW_W; x += 10) g.lineTo(x, ry0 + 2 + Math.sin(x * 0.11) * 1.5);
  for (let x = VIEW_W; x >= 0; x -= 10) g.lineTo(x, ry1 - 2 + Math.sin(x * 0.09 + 2) * 1.5);
  g.closePath();
  g.fillStyle = pattern(g, 'water', biome, 0.5); g.fill();
  const wg = g.createLinearGradient(0, ry0, 0, ry1);
  wg.addColorStop(0, 'rgba(0,10,20,0.45)'); wg.addColorStop(0.3, 'rgba(0,0,0,0)'); wg.addColorStop(0.8, 'rgba(0,0,0,0.05)'); wg.addColorStop(1, 'rgba(0,10,20,0.35)');
  g.fillStyle = wg; g.fill();
  g.restore();
  // rocks & reeds along banks
  for (let i = 0; i < 70; i++) {
    const top = rnd() < 0.5;
    const x = rnd() * VIEW_W;
    if (BRIDGES.some((b) => Math.abs(x - sx(b)) < 60)) continue;
    const y = (top ? ry0 + 3 : ry1 - 3) + (rnd() - 0.5) * 6;
    if (rnd() < 0.55) {
      const r = 2 + rnd() * 4;
      ellipse(g, x, y, r * 1.3, r); radialLit(g, x, y, r * 1.3, biome === 'winter' ? '#8a9096' : '#6f6a5e', 0.35, -0.45); outline(g, 0.6, 'rgba(20,20,15,0.5)');
    } else if (biome !== 'winter') {
      g.strokeStyle = shade(B.grassBlade[0], -0.1); g.lineWidth = 1.2;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 1.5, y + (top ? -2 : 2)); g.quadraticCurveTo(x + k * 1.5 + 2, y - 8, x + k * 2 + 3, y - 12 - rnd() * 4); g.stroke(); }
    }
  }

  // ---- concrete pads under towers (scorch-free base) ----
  for (const t of towers) {
    const cx = sx(t.x), cy = sy(t.y);
    const r = t.kind === 'king' ? 96 : 70;
    const gr = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, r);
    gr.addColorStop(0, 'rgba(70,60,40,0.35)'); gr.addColorStop(1, 'rgba(70,60,40,0)');
    g.fillStyle = gr; ellipse(g, cx, cy, r, r * DEPTH); g.fill();
  }

  // ---- decorations ----
  const deco = { flags: [], smoke: [], tufts: [], fires: [] };
  const avoid = (x, y, pad = 0) => {
    // keep decorations out of lanes, river, bridges and tower zones (tile coords)
    if (Math.abs(x - 3.5) < 1.3 + pad || Math.abs(x - 14.5) < 1.3 + pad) return true;
    if (y > RIVER_TOP - 0.6 && y < RIVER_BOTTOM + 0.6) return true;
    for (const t of towers) { const r = t.kind === 'king' ? 3 : 2.4; if (Math.abs(x - t.x) < r + pad && Math.abs(y - t.y) < r + pad) return true; }
    return false;
  };

  // craters
  for (let i = 0; i < 16; i++) {
    let x, y, tries = 0;
    do { x = 0.8 + rnd() * (ARENA_W - 1.6); y = 1 + rnd() * (ARENA_H - 2); tries++; } while (avoid(x, y, 0.3) && tries < 30);
    if (tries >= 30) continue;
    crater(g, sx(x), sy(y), 9 + rnd() * 12, rnd, B);
  }

  // sandbag walls along the river near the center and sides
  for (const [x, y, n, flip] of [[8.2, 18.3, 5, 0], [9.8, 13.7, 5, 1], [0.8, 18.4, 3, 0], [17.2, 13.6, 3, 1], [16.5, 18.6, 3, 0], [1.5, 13.4, 3, 1]]) {
    sandbagWall(g, sx(x), sy(y), n, rnd, flip);
  }
  // jersey barriers beside bridge entrances
  for (const b of BRIDGES) for (const [top, sgn] of [[true, -1], [true, 1], [false, -1], [false, 1]]) {
    const x = sx(b) + sgn * 64, y = top ? sy(RIVER_TOP) - 16 : sy(RIVER_BOTTOM) + 14;
    jersey(g, x, y, rnd);
  }
  // trenches in the back corners
  trench(g, sx(0.6), sy(30.9), sx(5.2), sy(31.2), rnd, B);
  trench(g, sx(12.8), sy(30.9), sx(17.4), sy(31.2), rnd, B);
  trench(g, sx(0.6), sy(1.0), sx(5.2), sy(0.8), rnd, B);
  trench(g, sx(12.8), sy(1.0), sx(17.4), sy(0.8), rnd, B);
  // barbed wire along both side edges
  for (let y = 2; y < ARENA_H - 1; y += 2.6) {
    if (y > RIVER_TOP - 1 && y < RIVER_BOTTOM + 1) continue;
    barbed(g, sx(0.18), sy(y), sx(0.18), sy(y + 2.2));
    barbed(g, sx(ARENA_W - 0.18), sy(y), sx(ARENA_W - 0.18), sy(y + 2.2));
  }
  // destroyed vehicles with smoke
  for (const [x, y, rot] of [[1.1, 19.6, 0.4], [16.9, 12.4, 3.6], [7.2, 9.4, 2.2], [10.8, 22.6, -0.9]]) {
    wreck(g, sx(x), sy(y), rot, rnd);
    deco.smoke.push({ x: sx(x), y: sy(y) - 8 });
    if (rnd() < 0.6) deco.fires.push({ x: sx(x) + 4, y: sy(y) - 2 });
  }
  // crates, drums and props near the towers
  for (const t of towers) {
    const cx = sx(t.x), cy = sy(t.y);
    const side = t.x < 9 ? -1 : 1;
    if (t.kind === 'cannon') {
      crate(g, cx + side * 62, cy + 18, rnd); crate(g, cx + side * 70, cy + 6, rnd);
      drum(g, cx - side * 58, cy + 22, rnd);
    } else {
      for (const s of [-1, 1]) { drum(g, cx + s * 108, cy + 10, rnd); drum(g, cx + s * 114, cy + 22, rnd); crate(g, cx + s * 120, cy - 8, rnd); }
      for (const s of [-1, 1]) deco.flags.push({ x: cx + s * 96, y: cy - 18, team: t.y < 16 ? 1 : 0, h: 46 });
    }
  }
  // trees and bushes at edges
  for (let i = 0; i < 26; i++) {
    const left = i % 2 === 0;
    const x = left ? -6 + rnd() * 26 : VIEW_W - 20 + rnd() * 26;
    const y = sy(rnd() * ARENA_H);
    if (Math.abs(y - sy(16)) < 40) continue;
    tree(g, x, y, 10 + rnd() * 10, rnd, B, biome);
  }
  // scattered grass tufts / stones (static)
  for (let i = 0; i < 260; i++) {
    const x = rnd() * ARENA_W, y = rnd() * ARENA_H;
    if (avoid(x, y)) continue;
    if (rnd() < 0.25) { const r = 1 + rnd() * 2; ellipse(g, sx(x), sy(y), r * 1.3, r); radialLit(g, sx(x), sy(y), r, '#77736a', 0.3, -0.4); }
    else if (deco.tufts.length < 70 && rnd() < 0.5) deco.tufts.push({ x: sx(x), y: sy(y), s: 0.7 + rnd() * 0.6, p: rnd() * 6 });
    else flowers(g, sx(x), sy(y), rnd, B, biome);
  }

  // ---- top margin: fortified perimeter beyond the arena ----
  const tg = g.createLinearGradient(0, 0, 0, ARENA_Y);
  tg.addColorStop(0, 'rgba(8,10,6,0.75)'); tg.addColorStop(1, 'rgba(8,10,6,0.25)');
  g.fillStyle = tg; g.fillRect(0, 0, VIEW_W, ARENA_Y);
  for (let x = 0; x < VIEW_W; x += 36) jersey(g, x + 18, ARENA_Y - 8, rnd);
  for (let x = 0; x < VIEW_W; x += 60) barbed(g, x, ARENA_Y - 26, x + 60, ARENA_Y - 26);

  // ---- lighting & color grading ----
  const sun = g.createLinearGradient(0, 0, VIEW_W, BG_H);
  sun.addColorStop(0, 'rgba(255,230,170,0.10)'); sun.addColorStop(0.5, 'rgba(0,0,0,0)'); sun.addColorStop(1, 'rgba(10,20,40,0.16)');
  g.fillStyle = sun; g.fillRect(0, 0, VIEW_W, BG_H);
  const vig = g.createRadialGradient(VIEW_W / 2, BG_H / 2, BG_H * 0.3, VIEW_W / 2, BG_H / 2, BG_H * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.38)');
  g.fillStyle = vig; g.fillRect(0, 0, VIEW_W, BG_H);

  return { canvas: c, w: VIEW_W, h: BG_H, deco, bridge: buildBridge(biome), tuft: buildTuftFrames(B), water: texture('water', biome) };
}

function crater(g, x, y, r, rnd, B) {
  const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r * 1.6);
  gr.addColorStop(0, 'rgba(25,18,10,0.7)'); gr.addColorStop(0.55, 'rgba(60,45,25,0.45)'); gr.addColorStop(0.75, 'rgba(150,130,90,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; ellipse(g, x, y, r * 1.6, r * 1.6 * DEPTH); g.fill();
  ellipse(g, x, y, r, r * DEPTH); g.fillStyle = 'rgba(30,22,12,0.55)'; g.fill();
  g.strokeStyle = 'rgba(200,180,140,0.25)'; g.lineWidth = 2; ellipse(g, x, y - 1, r * 1.1, r * 1.1 * DEPTH); g.stroke();
  for (let i = 0; i < 8; i++) { const a = rnd() * Math.PI * 2, d = r * (1.1 + rnd() * 0.6); ellipse(g, x + Math.cos(a) * d, y + Math.sin(a) * d * DEPTH, 1 + rnd() * 2, 1 + rnd()); g.fillStyle = 'rgba(60,48,30,0.6)'; g.fill(); }
}

function sandbagWall(g, x, y, n, rnd, flip) {
  for (let L = 0; L < 2; L++) for (let i = 0; i < n; i++) {
    const px = x + (i - (n - 1) / 2) * 12 + (L % 2) * 6 - 3, py = y - L * 4.5;
    ellipse(g, px, py + 3 + 2, 7, 3.5); g.fillStyle = 'rgba(0,0,0,0.2)'; g.fill();
    ellipse(g, px, py, 7, 4.2); radialLit(g, px, py, 7, shade('#a8956a', (rnd() - 0.5) * 0.15), 0.3, -0.45); outline(g, 0.8, 'rgba(50,38,18,0.75)');
    g.strokeStyle = 'rgba(70,55,25,0.4)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(px - 3, py); g.lineTo(px + 3, py); g.stroke();
  }
}

function jersey(g, x, y, rnd) {
  // concrete jersey barrier in angled view
  const w = 30, h = 9, d = 7;
  g.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(g, x - w / 2 + 3, y - 1, w, d + 3, 2); g.fill();
  poly(g, [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y], [x - w / 2, y]]); litFill(g, x, y - h, x, y, '#8d8a80', 0.1, -0.35); outline(g, 0.8);
  poly(g, [[x - w / 2 + 2, y - h - 4], [x + w / 2 - 2, y - h - 4], [x + w / 2, y - h], [x - w / 2, y - h]]); g.fillStyle = '#b3afa4'; g.fill(); outline(g, 0.8);
  g.fillStyle = '#d9b33a'; for (let k = -1; k <= 1; k += 2) g.fillRect(x + k * 8 - 2, y - h + 2, 4, 3);
}

function trench(g, x0, y0, x1, y1, rnd, B) {
  const pts = [];
  const n = 7;
  for (let i = 0; i <= n; i++) pts.push([x0 + (x1 - x0) * (i / n), y0 + (y1 - y0) * (i / n) + (i % 2 ? -7 : 7)]);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); };
  g.strokeStyle = 'rgba(60,45,25,0.6)'; g.lineWidth = 20; path(); g.stroke();
  g.strokeStyle = '#2a2016'; g.lineWidth = 12; path(); g.stroke();
  g.strokeStyle = '#4a3622'; g.lineWidth = 7; path(); g.stroke();
  // duckboards
  g.strokeStyle = '#7a5a36'; g.lineWidth = 1.2;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    for (let t = 0.1; t < 1; t += 0.2) { const px = ax + (bx - ax) * t, py = ay + (by - ay) * t; const ang = Math.atan2(by - ay, bx - ax) + Math.PI / 2; g.beginPath(); g.moveTo(px + Math.cos(ang) * 3, py + Math.sin(ang) * 3); g.lineTo(px - Math.cos(ang) * 3, py - Math.sin(ang) * 3); g.stroke(); }
  }
  for (let i = 0; i < pts.length; i += 2) { ellipse(g, pts[i][0], pts[i][1] - 9, 6, 3.6); radialLit(g, pts[i][0], pts[i][1] - 9, 6, '#a8956a', 0.3, -0.4); }
}

function barbed(g, x0, y0, x1, y1) {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(len / 5);
  g.strokeStyle = 'rgba(40,40,38,0.85)'; g.lineWidth = 0.8;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    g.moveTo(x + 4, y); g.arc(x, y, 4, 0, Math.PI * 2);
  }
  g.stroke();
  g.strokeStyle = 'rgba(160,160,150,0.35)'; g.lineWidth = 0.5;
  g.beginPath(); g.moveTo(x0, y0 - 3); g.lineTo(x1, y1 - 3); g.stroke();
}

function wreck(g, x, y, rot, rnd) {
  g.save(); g.translate(x, y); g.rotate(rot);
  ellipse(g, 4, 6, 34, 18); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill();
  const gr = g.createRadialGradient(0, 0, 4, 0, 0, 40); gr.addColorStop(0, 'rgba(10,8,6,0.8)'); gr.addColorStop(1, 'rgba(10,8,6,0)');
  g.fillStyle = gr; ellipse(g, 0, 0, 42, 26); g.fill();
  for (const s of [-1, 1]) { roundRect(g, -26, s * 13 - 4, 52, 8, 3); g.fillStyle = '#1f1d1a'; g.fill(); outline(g, 0.8); }
  roundRect(g, -24, -10, 48, 20, 3); litFill(g, -24, -10, 24, 10, '#3a3128', 0.15, -0.4); outline(g, 1);
  for (let i = 0; i < 10; i++) { ellipse(g, (rnd() - 0.5) * 40, (rnd() - 0.5) * 16, 2 + rnd() * 4, 1 + rnd() * 2); g.fillStyle = `rgba(${130 + rnd() * 50},${60 + rnd() * 20},20,0.5)`; g.fill(); }
  // turret blown off to the side
  g.save(); g.translate(18, -22); g.rotate(1.1);
  roundRect(g, -10, -8, 20, 16, 4); litFill(g, -10, -8, 10, 8, '#352d25', 0.15, -0.4); outline(g, 0.9);
  roundRect(g, 8, -1.5, 22, 3, 1.2); g.fillStyle = '#26221d'; g.fill();
  g.restore();
  g.restore();
}

function crate(g, x, y, rnd) {
  const w = 14, h = 9, d = 6;
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - w / 2 + 2, y, w, 4);
  poly(g, [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y], [x - w / 2, y]]); litFill(g, x, y - h, x, y, '#5d5a30', 0.05, -0.3); outline(g, 0.8);
  poly(g, [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2 - 2, y - h - d], [x - w / 2 + 2, y - h - d]]); g.fillStyle = '#7a7640'; g.fill(); outline(g, 0.8);
  g.fillStyle = '#c9b04a'; g.fillRect(x - 3, y - h + 3, 6, 2);
}

function drum(g, x, y, rnd) {
  const r = 5.2, h = 10;
  ellipse(g, x + 2, y + 1.5, r + 1, r * 0.5); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill();
  const col = rnd() < 0.5 ? '#4b5a2a' : '#7a2a1e';
  g.beginPath(); g.moveTo(x - r, y - h); g.lineTo(x - r, y); g.ellipse(x, y, r, r * 0.45, 0, Math.PI, 0, true); g.lineTo(x + r, y - h); g.closePath();
  litFill(g, x - r, y, x + r, y, col, 0.25, -0.4); outline(g, 0.7);
  ellipse(g, x, y - h, r, r * 0.45); g.fillStyle = shade(col, 0.2); g.fill(); outline(g, 0.7);
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x, y - h * 0.5, r, r * 0.45, 0, 0, Math.PI); g.stroke();
}

function tree(g, x, y, r, rnd, B, biome) {
  ellipse(g, x + r * 0.5, y + r * 0.45, r * 1.15, r * 0.7); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill();
  if (biome === 'desert') {
    // palm
    g.strokeStyle = '#6a5030'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - r, x + 3, y - r * 1.6); g.stroke();
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g.strokeStyle = B.tree[i % 3]; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x + 3, y - r * 1.6); g.quadraticCurveTo(x + 3 + Math.cos(a) * r * 0.7, y - r * 1.9 + Math.sin(a) * r * 0.3, x + 3 + Math.cos(a) * r * 1.2, y - r * 1.4 + Math.sin(a) * r * 0.5); g.stroke(); }
    return;
  }
  for (let k = 0; k < 3; k++) {
    const rr = r * (1 - k * 0.22), yy = y - k * r * 0.35;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + k;
      ellipse(g, x + Math.cos(a) * rr * 0.45, yy + Math.sin(a) * rr * 0.32, rr * 0.55, rr * 0.45);
      radialLit(g, x + Math.cos(a) * rr * 0.45, yy + Math.sin(a) * rr * 0.32, rr * 0.55, B.tree[(i + k) % 3], 0.25, -0.35);
    }
  }
  if (biome === 'winter') { for (let i = 0; i < 6; i++) { ellipse(g, x - r * 0.3 + rnd() * r * 0.6, y - r * 0.9 + rnd() * r * 0.6, 2 + rnd() * 3, 1.5 + rnd() * 1.5); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill(); } }
}

function flowers(g, x, y, rnd, B, biome) {
  if (biome === 'winter') { ellipse(g, x, y, 2 + rnd() * 3, 1 + rnd() * 1.5); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fill(); return; }
  const cols = biome === 'desert' ? ['#c9a86a', '#8a7a4a'] : ['#e8e2a0', '#d9a0c0', '#f4f0e0'];
  for (let i = 0; i < 3; i++) { ellipse(g, x + (rnd() - 0.5) * 6, y + (rnd() - 0.5) * 4, 1, 1); g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fill(); }
}

function buildTuftFrames(B) {
  const frames = [];
  for (let f = 0; f < 8; f++) {
    const { c, g } = makeCanvas(16 * ART_SCALE, 16 * ART_SCALE);
    g.scale(ART_SCALE, ART_SCALE);
    const sway = Math.sin((f / 8) * Math.PI * 2) * 2;
    const rnd = artRng(31);
    for (let i = 0; i < 7; i++) {
      const bx = 4 + rnd() * 8, h = 6 + rnd() * 6;
      g.strokeStyle = B.grassBlade[i % B.grassBlade.length]; g.lineWidth = 1.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx, 15); g.quadraticCurveTo(bx + sway * 0.4, 15 - h * 0.6, bx + sway + (rnd() - 0.5) * 3, 15 - h); g.stroke();
    }
    frames.push(c);
  }
  return frames;
}

function buildBridge(biome) {
  const w = BRIDGE_HALF * 2 * TILE_W + 8, h = (RIVER_BOTTOM - RIVER_TOP) * TILE_H + 26;
  const { c, g } = makeCanvas(w * ART_SCALE, (h + 10) * ART_SCALE);
  g.scale(ART_SCALE, ART_SCALE);
  const rnd = artRng(555);
  const x0 = 6, x1 = w - 6, y0 = 4, y1 = h - 4;
  // shadow on water
  g.fillStyle = 'rgba(0,10,15,0.35)'; g.fillRect(x0 + 4, y0 + 6, x1 - x0, y1 - y0 + 4);
  // support girders (side faces, visible due to angle)
  roundRect(g, x0 - 2, y1 - 2, x1 - x0 + 4, 8, 1); litFill(g, x0, y1, x1, y1 + 8, '#3f4447', 0.1, -0.4); outline(g, 0.9);
  // deck planks
  roundRect(g, x0, y0, x1 - x0, y1 - y0, 2);
  g.fillStyle = pattern(g, 'wood', biome, 0.5); g.fill(); outline(g, 1.2);
  for (let y = y0 + 3; y < y1; y += 5) {
    g.fillStyle = 'rgba(20,12,4,0.45)'; g.fillRect(x0 + 1, y, x1 - x0 - 2, 0.9);
    g.fillStyle = `rgba(255,230,180,${0.04 + rnd() * 0.06})`; g.fillRect(x0 + 1, y + 1, x1 - x0 - 2, 3);
  }
  // steel tread plates down the middle
  for (const off of [-14, 14]) {
    const cx = w / 2 + off;
    roundRect(g, cx - 7, y0 - 1, 14, y1 - y0 + 2, 1); litFill(g, cx - 7, y0, cx + 7, y1, '#6c7376', 0.2, -0.3); outline(g, 0.6);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = y0 + 2; y < y1; y += 3) { g.fillRect(cx - 5, y, 3, 0.7); g.fillRect(cx + 2, y + 1.5, 3, 0.7); }
  }
  // side rails with rivets
  for (const x of [x0 - 1, x1 - 4]) {
    roundRect(g, x, y0 - 4, 5, y1 - y0 + 8, 1.5); litFill(g, x, y0, x + 5, y1, '#5a6164', 0.3, -0.4); outline(g, 0.8);
    for (let y = y0; y < y1; y += 7) rivet(g, x + 2.5, y, 0.9, '#9aa2a6');
  }
  // sandbags at bridge ends
  for (const yy of [y0 - 3, y1 + 1]) for (const xx of [x0 + 2, x1 - 2]) { ellipse(g, xx, yy, 6, 3.6); radialLit(g, xx, yy, 6, '#a8956a', 0.3, -0.45); outline(g, 0.7, 'rgba(50,38,18,0.75)'); }
  return { img: c, w, h: h + 10, ox: w / 2, oy: 4 + (y0 - 4) };
}
