// Procedural top-down vehicle and aircraft sprites (facing +x).
import { makeCanvas, artRng, shade, ellipse, roundRect, radialLit, camo, poly, litFill, rivet, silhouette, ART_SCALE } from './paint.js';
import { TEAM_COLORS } from '../core/config.js';

export const VEHICLE_PAINT = [
  { base: '#59683a', camo: ['#3d4a24', '#7a8748', '#2c3519'], metal: '#3b3f3c', track: '#2a2a27' },
  { base: '#a8946a', camo: ['#86744c', '#c4b388', '#6a5a3c'], metal: '#3b3f3c', track: '#2a2a27' },
];

function outline(g, w = 1.2, c = 'rgba(10,12,8,0.8)') { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }

function frameCanvas(w, h, draw) {
  const { c, g } = makeCanvas(w * ART_SCALE, h * ART_SCALE);
  g.translate((w * ART_SCALE) / 2, (h * ART_SCALE) / 2);
  g.scale(ART_SCALE, ART_SCALE);
  g.lineJoin = 'round';
  draw(g);
  return c;
}

function tracks(g, L, W, tw, offset, P) {
  for (const s of [-1, 1]) {
    const y = s * (W / 2 - tw / 2);
    roundRect(g, -L / 2, y - tw / 2, L, tw, tw * 0.45);
    g.fillStyle = P.track; g.fill(); outline(g, 1);
    g.save();
    roundRect(g, -L / 2, y - tw / 2, L, tw, tw * 0.45); g.clip();
    for (let x = -L / 2 - 4 + (offset % 4); x < L / 2 + 4; x += 4) {
      g.fillStyle = '#4a4a44'; g.fillRect(x, y - tw / 2, 1.6, tw);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 1.6, y - tw / 2, 0.8, tw);
    }
    const gr = g.createLinearGradient(0, y - tw / 2, 0, y + tw / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = gr; g.fillRect(-L / 2, y - tw / 2, L, tw);
    g.restore();
  }
}

function hullBody(g, pts, P, rnd, bounds) {
  poly(g, pts);
  litFill(g, bounds.x, bounds.y, bounds.x + bounds.w * 0.3, bounds.y + bounds.h, P.base, 0.22, -0.3);
  poly(g, pts);
  camo(g, bounds, P.camo, rnd, 12, 0.2);
  poly(g, pts);
  outline(g, 1.3);
}

function teamStar(g, x, y, r, team) {
  const tc = TEAM_COLORS[team];
  ellipse(g, x, y, r, r); g.fillStyle = tc.dark; g.fill();
  ellipse(g, x, y, r * 0.82, r * 0.82); g.fillStyle = tc.main; g.fill();
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.3 : r * 0.7;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fillStyle = '#f4f1e4'; g.fill();
}

function grille(g, x, y, w, h) {
  roundRect(g, x, y, w, h, 1); g.fillStyle = '#23251f'; g.fill();
  g.fillStyle = 'rgba(140,140,120,0.35)';
  for (let i = 1; i < h; i += 2) g.fillRect(x + 0.6, y + i, w - 1.2, 0.7);
}

// ---------------- tanks ----------------
const TANK_SPECS = {
  light_tank: { L: 50, W: 34, tw: 7.5, turretR: 10, barrel: 24, barrelW: 3, box: 76 },
  battle_tank: { L: 68, W: 46, tw: 10, turretR: 14, barrel: 38, barrelW: 4.2, box: 110 },
  artillery: { L: 62, W: 40, tw: 9, turretR: 13, barrel: 42, barrelW: 4.6, box: 110, rearTurret: true },
  apc: { L: 60, W: 34, wheels: true, turretR: 6.5, barrel: 16, barrelW: 2.2, box: 84 },
  sentry_turret: { base: true, turretR: 8, barrel: 16, barrelW: 2, box: 64 },
};

function drawTankHull(g, id, team, frame) {
  const S = TANK_SPECS[id];
  const P = VEHICLE_PAINT[team];
  const rnd = artRng(id.length * 31 + team * 7);
  const { L, W } = S;
  // soft ground shadow is drawn at runtime
  if (S.wheels) {
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = -L / 2 + 8 + i * ((L - 16) / 3);
      roundRect(g, x - 5, s * (W / 2) - 4, 10, 8, 3); g.fillStyle = '#1e1f1c'; g.fill(); outline(g, 0.8);
      g.fillStyle = '#3e403a';
      const k = ((frame % 4) / 4) * 10;
      for (let t = -5 + k % 3.3; t < 5; t += 3.3) g.fillRect(x + t, s * (W / 2) - 4, 1, 8);
    }
    const pts = [[-L / 2, -W / 2 + 2], [L / 2 - 10, -W / 2 + 2], [L / 2, -W / 2 + 9], [L / 2, W / 2 - 9], [L / 2 - 10, W / 2 - 2], [-L / 2, W / 2 - 2]];
    hullBody(g, pts, P, rnd, { x: -L / 2, y: -W / 2, w: L, h: W });
    // panel lines and details
    g.strokeStyle = 'rgba(20,20,12,0.45)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(L / 2 - 10, -W / 2 + 4); g.lineTo(L / 2 - 10, W / 2 - 4); g.moveTo(-L / 2 + 14, -W / 2 + 4); g.lineTo(-L / 2 + 14, W / 2 - 4); g.stroke();
    roundRect(g, -L / 2 + 1.5, -6, 6, 12, 1.5); g.fillStyle = shade(P.base, -0.25); g.fill(); outline(g, 0.6); // rear door
    g.fillStyle = TEAM_COLORS[team].main; g.fillRect(-L / 2 + 2.5, -4.5, 4, 9);
    grille(g, L / 2 - 20, -W / 2 + 5, 7, 8);
    for (const s of [-1, 1]) { ellipse(g, L / 2 - 1.5, s * (W / 2 - 6), 1.6, 1.6); g.fillStyle = '#fff3b0'; g.fill(); }
    teamStar(g, -4, W / 2 - 7, 4, team);
    for (let i = 0; i < 3; i++) roundRect(g, -L / 2 + 18 + i * 7, -W / 2 + 4, 5, 3, 1), g.fillStyle = '#2e3220', g.fill();
    return;
  }
  tracks(g, L, W, S.tw, frame, P);
  // fenders/side skirts
  for (const s of [-1, 1]) {
    const y = s * (W / 2 - S.tw / 2);
    roundRect(g, -L / 2 + 3, y - S.tw / 2 + (s > 0 ? S.tw * 0.45 : 0), L - 6, S.tw * 0.55, 1.5);
    g.fillStyle = shade(P.base, -0.12); g.fill(); outline(g, 0.7);
  }
  const hw = W / 2 - S.tw + 2;
  const pts = [[-L / 2 + 2, -hw], [L / 2 - 8, -hw], [L / 2 - 1, -hw + 5], [L / 2 - 1, hw - 5], [L / 2 - 8, hw], [-L / 2 + 2, hw]];
  hullBody(g, pts, P, rnd, { x: -L / 2, y: -hw, w: L, h: hw * 2 });
  // engine deck
  grille(g, -L / 2 + 4, -hw + 3, L * 0.18, hw * 2 - 6);
  g.strokeStyle = 'rgba(20,20,12,0.4)'; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(-L / 2 + 4 + L * 0.22, -hw + 2); g.lineTo(-L / 2 + 4 + L * 0.22, hw - 2); g.stroke();
  // exhausts
  for (const s of [-1, 1]) { roundRect(g, -L / 2 - 1, s * (hw - 3) - 1.5, 4, 3, 1); g.fillStyle = '#1a1a18'; g.fill(); }
  // headlights + tow hooks
  for (const s of [-1, 1]) { ellipse(g, L / 2 - 3, s * (hw - 2.5), 1.6, 1.6); g.fillStyle = '#fff1a8'; g.fill(); outline(g, 0.5); }
  // driver hatch
  ellipse(g, L / 2 - 12, -hw * 0.45, 3.2, 3.2); radialLit(g, L / 2 - 12, -hw * 0.45, 3.2, shade(P.base, -0.1), 0.3, -0.4); outline(g, 0.7);
  // spare track links & tools
  for (let i = 0; i < 4; i++) { roundRect(g, -2 + i * 4, hw - 4, 3.2, 3, 0.6); g.fillStyle = '#34342e'; g.fill(); }
  g.fillStyle = '#5a4a32'; g.fillRect(-L * 0.2, -hw + 2, L * 0.25, 1.4);
  // team marking on rear deck
  g.fillStyle = TEAM_COLORS[team].main;
  g.fillRect(-L / 2 + 2.5, -hw + 1, 2.6, hw * 2 - 2);
  // panel bolts
  for (let i = 0; i < 5; i++) { rivet(g, -L / 2 + 10 + i * (L - 20) / 4, -hw + 1.6, 0.6); rivet(g, -L / 2 + 10 + i * (L - 20) / 4, hw - 1.6, 0.6); }
}

function drawTurret(g, id, team) {
  const S = TANK_SPECS[id];
  const P = VEHICLE_PAINT[team];
  const rnd = artRng(id.length * 17 + team * 3 + 5);
  const r = S.turretR;
  if (id === 'sentry_turret') {
    roundRect(g, -r, -r * 0.8, r * 1.8, r * 1.6, 3); litFill(g, -r, -r, r, r, '#4f5550', 0.3, -0.4); outline(g);
    g.fillStyle = TEAM_COLORS[team].main; g.fillRect(-r + 1, -r * 0.8 + 1, 2.4, r * 1.6 - 2);
    roundRect(g, -3, -3, 6, 6, 1.5); g.fillStyle = '#1e211f'; g.fill();
    ellipse(g, 2, 0, 1.6, 1.6); g.fillStyle = '#ff3b2f'; g.fill(); // sensor eye
    return;
  }
  if (id === 'apc') {
    ellipse(g, 0, 0, r, r); radialLit(g, 0, 0, r, shade(P.base, -0.05), 0.35, -0.4); outline(g);
    ellipse(g, -1, 0, r * 0.45, r * 0.45); g.fillStyle = '#2a2d22'; g.fill();
    return;
  }
  let pts;
  if (id === 'artillery') {
    pts = [[-r * 1.3, -r], [r * 0.9, -r], [r * 1.25, -r * 0.55], [r * 1.25, r * 0.55], [r * 0.9, r], [-r * 1.3, r]];
  } else {
    pts = [[-r * 1.1, -r * 0.75], [-r * 0.4, -r * 0.95], [r * 0.7, -r * 0.8], [r * 1.15, -r * 0.3], [r * 1.15, r * 0.3], [r * 0.7, r * 0.8], [-r * 0.4, r * 0.95], [-r * 1.1, r * 0.75]];
  }
  poly(g, pts);
  litFill(g, -r, -r, r * 0.3, r, P.base, 0.3, -0.35);
  poly(g, pts);
  camo(g, { x: -r * 1.3, y: -r, w: r * 2.6, h: r * 2 }, P.camo, rnd, 8, 0.25);
  poly(g, pts); outline(g, 1.3);
  // bevel highlight
  g.strokeStyle = 'rgba(255,255,230,0.25)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(pts[0][0] + 1, pts[0][1] + 1); for (let i = 1; i < pts.length / 2; i++) g.lineTo(pts[i][0], pts[i][1] + 1); g.stroke();
  // commander cupola + hatch
  ellipse(g, -r * 0.35, -r * 0.35, r * 0.34, r * 0.34); radialLit(g, -r * 0.35, -r * 0.35, r * 0.34, shade(P.base, -0.15), 0.35, -0.4); outline(g, 0.8);
  ellipse(g, -r * 0.35, r * 0.4, r * 0.24, r * 0.24); g.fillStyle = shade(P.base, -0.3); g.fill(); outline(g, 0.6);
  // smoke dischargers
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { ellipse(g, r * 0.55 - i * 2.2, s * (r * 0.86 - 0.5), 0.9, 0.9); g.fillStyle = '#20231c'; g.fill(); }
  // antenna base
  ellipse(g, -r * 0.9, r * 0.55, 0.9, 0.9); g.fillStyle = '#111'; g.fill();
  // team stripe
  g.fillStyle = TEAM_COLORS[team].main; g.fillRect(-r * 1.1 + 0.5, -r * 0.5, 2, r);
}

function drawBarrel(g, id, team) {
  const S = TANK_SPECS[id];
  const P = VEHICLE_PAINT[team];
  const len = S.barrel, w = S.barrelW;
  if (id === 'sentry_turret') {
    for (const s of [-1, 1]) { roundRect(g, 0, s * 2.2 - 0.9, len, 1.8, 0.6); g.fillStyle = '#26292a'; g.fill(); outline(g, 0.6); }
    return;
  }
  if (id === 'apc') { roundRect(g, 0, -w / 2, len, w, 0.7); g.fillStyle = '#26292a'; g.fill(); outline(g, 0.6); return; }
  // mantlet
  roundRect(g, -2, -w * 1.4, 7, w * 2.8, 1.5); litFill(g, -2, -w * 1.4, 5, w * 1.4, shade(P.base, -0.1)); outline(g, 0.9);
  roundRect(g, 3, -w / 2, len - 3, w, w * 0.45);
  const gr = g.createLinearGradient(0, -w / 2, 0, w / 2);
  gr.addColorStop(0, shade(P.base, 0.15)); gr.addColorStop(0.5, shade(P.base, -0.05)); gr.addColorStop(1, shade(P.base, -0.45));
  g.fillStyle = gr; g.fill(); outline(g, 0.9);
  // fume extractor + muzzle brake
  roundRect(g, len * 0.45, -w * 0.72, len * 0.16, w * 1.44, w * 0.5); g.fillStyle = shade(P.base, -0.15); g.fill(); outline(g, 0.7);
  roundRect(g, len - 4, -w * 0.78, 5, w * 1.56, 1); g.fillStyle = '#2b2d2a'; g.fill(); outline(g, 0.7);
}

export function buildVehicleSheet(id, team) {
  const S = TANK_SPECS[id];
  const box = S.box;
  const hull = [];
  if (S.base) {
    hull.push(frameCanvas(box, box, (g) => drawSentryBase(g, team)));
  } else {
    for (let f = 0; f < 4; f++) hull.push(frameCanvas(box, box, (g) => drawTankHull(g, id, team, f)));
  }
  const tb = Math.max(48, S.turretR * 4.5);
  const turret = frameCanvas(tb, tb, (g) => drawTurret(g, id, team));
  const barrel = frameCanvas(S.barrel * 2 + 8, 16, (g) => { g.translate(0, 0); drawBarrel(g, id, team); });
  const wreck = frameCanvas(box, box, (g) => {
    if (S.base) drawSentryBase(g, team, true);
    else { drawTankHull(g, id, team, 0); g.save(); g.translate(S.rearTurret ? -6 : 0, 0); drawTurret(g, id, team); g.restore(); }
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createRadialGradient(0, 0, 2, 0, 0, box / 2);
    gr.addColorStop(0, 'rgba(20,14,8,0.92)'); gr.addColorStop(1, 'rgba(40,30,20,0.75)');
    g.fillStyle = gr; g.fillRect(-box / 2, -box / 2, box, box);
    const rnd = artRng(9);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(${120 + rnd() * 60},${60 + rnd() * 30},20,0.35)`; ellipse(g, (rnd() - 0.5) * box * 0.6, (rnd() - 0.5) * box * 0.4, 2 + rnd() * 4, 1 + rnd() * 3); g.fill(); }
  });
  return {
    hull, turret, barrel, wreck, box, turretBox: tb,
    barrelLen: S.barrel, barrelW: S.barrel * 2 + 8, turretOffset: S.rearTurret ? -8 : id === 'apc' ? 8 : 0,
    shadow: silhouette(hull[0], 'rgba(0,0,0,1)'),
  };
}

function drawSentryBase(g, team, broken = false) {
  const rnd = artRng(44 + team);
  // ring of sandbags
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (broken && i % 3 === 0) continue;
    const x = Math.cos(a) * 15, y = Math.sin(a) * 15;
    ellipse(g, x, y, 6, 4, a + Math.PI / 2);
    radialLit(g, x, y, 6, '#a39066', 0.25, -0.45);
    g.strokeStyle = 'rgba(40,30,15,0.7)'; g.lineWidth = 0.8; g.stroke();
  }
  ellipse(g, 0, 0, 11, 11); radialLit(g, 0, 0, 11, '#5a5f57', 0.2, -0.4); outline(g);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; g.strokeStyle = '#2a2c2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); g.stroke(); }
  ellipse(g, 0, 0, 4, 4); g.fillStyle = TEAM_COLORS[team].main; g.fill();
}

// ---------------- aircraft ----------------
const AIR_PAINT = [
  { base: '#56653a', camo: ['#3f4c26', '#6f7c45'], belly: '#465530' },
  { base: '#8f8160', camo: ['#776a4a', '#ab9c78'], belly: '#7a6c4e' },
];

export function buildHeliSheet(team) {
  const P = AIR_PAINT[team];
  const rnd = artRng(301 + team);
  const draw = (g) => {
    // tail boom
    roundRect(g, -40, -2.2, 34, 4.4, 2); litFill(g, -40, -2.2, -40, 2.2, P.base, 0.25, -0.35); outline(g, 1);
    // horizontal stabilizer
    roundRect(g, -33, -8, 5, 16, 1.5); litFill(g, -33, -8, -28, 8, shade(P.base, -0.05)); outline(g, 0.8);
    // tail fin + tail rotor mount
    roundRect(g, -43, -3, 6, 6, 1.5); g.fillStyle = shade(P.base, -0.2); g.fill(); outline(g, 0.8);
    // stub wings with rocket pods
    roundRect(g, -6, -19, 9, 38, 2); litFill(g, -6, -19, 3, 19, shade(P.base, -0.1)); outline(g, 1);
    for (const s of [-1, 1]) {
      roundRect(g, -9, s * 15 - 3, 15, 6, 3);
      const gr = g.createLinearGradient(0, s * 15 - 3, 0, s * 15 + 3); gr.addColorStop(0, '#5a5f55'); gr.addColorStop(1, '#2c302a');
      g.fillStyle = gr; g.fill(); outline(g, 0.8);
      for (let k = -1; k <= 1; k++) { ellipse(g, 6, s * 15 + k * 1.7, 0.8, 0.8); g.fillStyle = '#c0392b'; g.fill(); }
      roundRect(g, -6, s * 9 - 1.6, 10, 3.2, 1.5); g.fillStyle = '#3a3f38'; g.fill(); // missile rail
    }
    // fuselage
    g.beginPath();
    g.moveTo(-10, -6); g.bezierCurveTo(4, -8.5, 20, -7, 28, -3); g.quadraticCurveTo(31, 0, 28, 3); g.bezierCurveTo(20, 7, 4, 8.5, -10, 6); g.closePath();
    litFill(g, -10, -8, -4, 8, P.base, 0.28, -0.4);
    g.save(); g.clip(); camo(g, { x: -10, y: -8, w: 40, h: 16 }, P.camo, rnd, 6, 0.3); g.restore();
    g.beginPath();
    g.moveTo(-10, -6); g.bezierCurveTo(4, -8.5, 20, -7, 28, -3); g.quadraticCurveTo(31, 0, 28, 3); g.bezierCurveTo(20, 7, 4, 8.5, -10, 6); g.closePath();
    outline(g, 1.3);
    // engines
    for (const s of [-1, 1]) { roundRect(g, -9, s * 6.5 - 2.6, 13, 5.2, 2.4); litFill(g, -9, s * 6.5 - 2.6, 4, s * 6.5 + 2.6, shade(P.base, -0.15)); outline(g, 0.8); ellipse(g, -9, s * 6.5, 1.4, 2); g.fillStyle = '#151515'; g.fill(); }
    // tandem canopy
    for (const [cx, r] of [[18, 4.4], [9, 4.8]]) {
      ellipse(g, cx, 0, r * 1.2, r * 0.85);
      const gr = g.createLinearGradient(cx - r, -r, cx + r, r); gr.addColorStop(0, '#bfe6ff'); gr.addColorStop(0.4, '#3d6f8f'); gr.addColorStop(1, '#0f2433');
      g.fillStyle = gr; g.fill(); outline(g, 0.9);
      ellipse(g, cx - r * 0.3, -r * 0.35, r * 0.5, r * 0.22, -0.3); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill();
    }
    // chin gun
    roundRect(g, 27, -1, 8, 2, 0.6); g.fillStyle = '#1e2020'; g.fill();
    // rotor hub
    ellipse(g, 2, 0, 3.2, 3.2); radialLit(g, 2, 0, 3.2, '#3a3e3a', 0.4, -0.4); outline(g, 0.6);
    // team marking
    teamStar(g, -20, 0, 3.2, team);
  };
  const body = frameCanvas(96, 64, draw);
  return { body, shadow: silhouette(body, 'rgba(0,0,0,1)'), w: 96, h: 64 };
}

export function buildJetSheet(team) {
  const P = AIR_PAINT[team];
  const steel = team === 0 ? '#6c7a6a' : '#8d8a7c';
  const draw = (g) => {
    // wings
    const wing = [[8, -3], [-12, -27], [-20, -27], [-14, -5]];
    for (const s of [-1, 1]) {
      poly(g, wing.map(([x, y]) => [x, y * s]));
      litFill(g, -20, -27 * s, 8, 0, shade(steel, -0.05), 0.25, -0.35); outline(g, 1);
      g.fillStyle = TEAM_COLORS[team].main; poly(g, [[-13.5, -24 * s], [-19, -24 * s], [-19.6, -26.6 * s], [-12.3, -26.6 * s]]); g.fill();
      roundRect(g, -10, s * 17 - 1.4, 12, 2.8, 1.2); g.fillStyle = '#e6e2d6'; g.fill(); outline(g, 0.6); // missile
    }
    // tailplanes
    for (const s of [-1, 1]) { poly(g, [[-22, -4 * s], [-32, -13 * s], [-36, -13 * s], [-33, -3 * s]]); litFill(g, -36, -13 * s, -22, 0, shade(steel, -0.1)); outline(g, 0.9); }
    // fuselage
    g.beginPath(); g.moveTo(38, 0); g.quadraticCurveTo(26, -5.2, 6, -5.6); g.lineTo(-34, -4.6); g.lineTo(-36, 0); g.lineTo(-34, 4.6); g.lineTo(6, 5.6); g.quadraticCurveTo(26, 5.2, 38, 0); g.closePath();
    litFill(g, -36, -6, -30, 6, steel, 0.3, -0.4); outline(g, 1.3);
    // spine highlight
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(30, -1); g.lineTo(-30, -1); g.stroke();
    // twin fins (top-down they're thin lines)
    for (const s of [-1, 1]) { roundRect(g, -34, s * 3.4 - 0.9, 14, 1.8, 0.8); g.fillStyle = shade(steel, -0.3); g.fill(); }
    // canopy
    ellipse(g, 18, 0, 8, 2.9); { const gr = g.createLinearGradient(10, -3, 26, 3); gr.addColorStop(0, '#ffe7a8'); gr.addColorStop(0.35, '#b88a2e'); gr.addColorStop(1, '#3d2a0a'); g.fillStyle = gr; g.fill(); } outline(g, 0.8);
    ellipse(g, 16, -1, 3.5, 0.9); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fill();
    // intakes & nozzle
    for (const s of [-1, 1]) { roundRect(g, 0, s * 5.2 - 1.2, 8, 2.4, 1); g.fillStyle = '#1e201e'; g.fill(); }
    ellipse(g, -36, 0, 1.6, 3.6); g.fillStyle = '#2a2420'; g.fill(); outline(g, 0.6);
    teamStar(g, -16, 13, 3, team); teamStar(g, -16, -13, 3, team);
  };
  const body = frameCanvas(84, 64, draw);
  return { body, shadow: silhouette(body, 'rgba(0,0,0,1)'), w: 84, h: 64 };
}

export function buildDroneSheet(team) {
  const tc = TEAM_COLORS[team];
  const draw = (g) => {
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      g.strokeStyle = '#25282a'; g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(sx * 9, sy * 9); g.stroke();
      ellipse(g, sx * 9, sy * 9, 2.4, 2.4); radialLit(g, sx * 9, sy * 9, 2.4, '#4a4f52', 0.4, -0.4); outline(g, 0.6);
    }
    roundRect(g, -6, -4.5, 12, 9, 3); litFill(g, -6, -4.5, 6, 4.5, '#3d4346', 0.35, -0.4); outline(g, 1);
    g.fillStyle = tc.main; g.fillRect(-5, -1, 4, 2);
    ellipse(g, 4.5, 0, 2.2, 2.2); g.fillStyle = '#0c0f12'; g.fill();
    ellipse(g, 4.9, -0.5, 0.8, 0.8); g.fillStyle = '#7fd4ff'; g.fill();
  };
  const body = frameCanvas(36, 36, draw);
  return { body, shadow: silhouette(body, 'rgba(0,0,0,1)'), w: 36, h: 36 };
}

export function buildBomber() {
  const steel = '#5c625e';
  const draw = (g) => {
    for (const s of [-1, 1]) {
      poly(g, [[6, -4 * s], [-14, -46 * s], [-22, -46 * s], [-16, -4 * s]]); litFill(g, -22, -46 * s, 6, 0, steel); outline(g);
      for (const k of [16, 30]) { roundRect(g, -8 - k * 0.35, s * k - 2, 10, 4, 2); g.fillStyle = '#2e3230'; g.fill(); }
    }
    for (const s of [-1, 1]) { poly(g, [[-30, -4 * s], [-40, -16 * s], [-44, -16 * s], [-41, -3 * s]]); litFill(g, -44, -16 * s, -30, 0, steel); outline(g); }
    roundRect(g, -44, -6, 84, 12, 6); litFill(g, -44, -6, -40, 6, steel, 0.3, -0.4); outline(g, 1.3);
    ellipse(g, 32, 0, 6, 3); g.fillStyle = '#2b3a44'; g.fill();
  };
  const body = frameCanvas(100, 100, draw);
  return { body, shadow: silhouette(body, 'rgba(0,0,0,1)') };
}

export function buildMissile() {
  const draw = (g) => {
    for (const s of [-1, 1]) { poly(g, [[-14, 0], [-20, s * 7], [-22, s * 7], [-19, 0]]); g.fillStyle = '#4a4f4c'; g.fill(); outline(g, 0.7); }
    roundRect(g, -20, -3, 36, 6, 3); litFill(g, -20, -3, -20, 3, '#d8d4c6', 0.3, -0.45); outline(g, 1);
    g.beginPath(); g.moveTo(16, -3); g.quadraticCurveTo(24, 0, 16, 3); g.closePath(); g.fillStyle = '#b8352a'; g.fill(); outline(g, 0.8);
    g.fillStyle = '#c9a548'; g.fillRect(4, -3, 2, 6);
    for (const s of [-1, 1]) { poly(g, [[2, 0], [-2, s * 5], [-4, s * 5], [-2, 0]]); g.fillStyle = '#4a4f4c'; g.fill(); }
  };
  return frameCanvas(50, 24, draw);
}

export function buildRocket() {
  const draw = (g) => {
    roundRect(g, -6, -1.3, 11, 2.6, 1.2); g.fillStyle = '#d6d2c2'; g.fill(); outline(g, 0.5);
    g.beginPath(); g.moveTo(5, -1.3); g.lineTo(8, 0); g.lineTo(5, 1.3); g.closePath(); g.fillStyle = '#8a2a1e'; g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-4, 0); g.lineTo(-6.5, s * 2.8); g.lineTo(-6.5, 0); g.fillStyle = '#4a4f4c'; g.fill(); }
  };
  return frameCanvas(20, 10, draw);
}

export function buildBomb() {
  const draw = (g) => {
    ellipse(g, 0, 0, 7, 3.2); litFill(g, -7, -3, -7, 3, '#4a5048', 0.3, -0.45); outline(g, 0.8);
    for (const s of [-1, 1]) { poly(g, [[-5, 0], [-9, s * 4], [-10, s * 4], [-8, 0]]); g.fillStyle = '#3a3f38'; g.fill(); }
    g.fillStyle = '#c9a548'; g.fillRect(2, -3, 1.2, 6);
  };
  return frameCanvas(24, 12, draw);
}
