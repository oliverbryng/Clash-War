// Procedural top-down infantry sprite sheets. Sprites face +x (angle 0) and are rotated at draw time.
import { makeCanvas, artRng, shade, ellipse, roundRect, radialLit, camo, poly, ART_SCALE } from './paint.js';
import { TEAM_COLORS } from '../core/config.js';

export const UNIFORMS = [
  { base: '#566733', camo: ['#3c4a20', '#76843f', '#2a3317', '#8a8f52'], skin: '#d9a77c', gear: '#3f4526', boot: '#2b2318', metal: '#2a2d2e' },
  { base: '#9b8a60', camo: ['#7a6a45', '#b9a87c', '#5d5038', '#c8b98e'], skin: '#c48a62', gear: '#6a5a3c', boot: '#3a2c1c', metal: '#2a2d2e' },
];

export const INFANTRY_TYPES = {
  rifleman: { scale: 1.0, weapon: 'rifle', pack: 'backpack', head: 'helmet' },
  heavy_gunner: { scale: 1.22, weapon: 'mg', pack: 'ammo', head: 'helmet', bulky: true },
  sniper: { scale: 1.0, weapon: 'sniper', pack: 'ghillie', head: 'boonie' },
  rocket_trooper: { scale: 1.05, weapon: 'launcher', pack: 'rockets', head: 'helmet' },
  combat_medic: { scale: 1.0, weapon: 'pistol', pack: 'medbag', head: 'medic' },
  flamethrower: { scale: 1.1, weapon: 'flamer', pack: 'tanks', head: 'gasmask' },
  paratrooper: { scale: 0.98, weapon: 'smg', pack: 'reserve', head: 'para' },
};

const SZ = 54; // logical sprite box (px); actual canvas is SZ*ART_SCALE*scale

function outline(g, w = 1.1) { g.strokeStyle = 'rgba(12,14,8,0.75)'; g.lineWidth = w; g.stroke(); }

function drawWeapon(g, kind, U) {
  const m = U.metal;
  switch (kind) {
    case 'rifle':
      roundRect(g, -2, 2.2, 10, 3, 1.2); g.fillStyle = shade(m, 0.1); g.fill(); outline(g, 0.8);   // stock/body
      roundRect(g, 6, 2.6, 14, 2.2, 0.8); g.fillStyle = m; g.fill(); outline(g, 0.7);               // barrel + handguard
      g.fillStyle = shade(m, 0.3); g.fillRect(7, 2.9, 6, 0.7);
      g.fillStyle = '#1b1c1c'; g.fillRect(4.5, 4.6, 2.4, 3.2);                                      // magazine
      g.fillStyle = shade(m, -0.2); g.fillRect(19.5, 3.1, 2.5, 1.2);                                  // muzzle
      break;
    case 'smg':
      roundRect(g, 0, 2.2, 9, 3.2, 1.2); g.fillStyle = m; g.fill(); outline(g, 0.8);
      roundRect(g, 8, 2.9, 6, 1.8, 0.6); g.fillStyle = shade(m, -0.15); g.fill();
      g.fillStyle = '#1b1c1c'; g.fillRect(4, 5, 2, 3.4);
      break;
    case 'pistol':
      roundRect(g, 7, 2.4, 6, 2.2, 0.8); g.fillStyle = m; g.fill(); outline(g, 0.7);
      break;
    case 'mg':
      roundRect(g, -3, 1.6, 13, 4.6, 1.5); g.fillStyle = shade(m, 0.08); g.fill(); outline(g, 0.9);
      roundRect(g, 9, 2.6, 16, 2.6, 0.9); g.fillStyle = m; g.fill(); outline(g, 0.8);
      for (let i = 0; i < 5; i++) { g.fillStyle = shade(m, 0.35); g.fillRect(10 + i * 2.6, 2.7, 1.2, 2.4); }  // cooling jacket holes
      g.fillStyle = '#4c4a2a'; roundRect(g, 1, 6, 6, 5, 1); g.fill(); outline(g, 0.7);             // ammo box
      g.strokeStyle = '#c9a548'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(3.5, 6); g.quadraticCurveTo(5, 4, 7, 3.6); g.stroke();  // belt
      g.fillStyle = shade(m, -0.3); g.fillRect(24, 2.8, 3, 2.2);
      break;
    case 'sniper':
      roundRect(g, -4, 2.2, 12, 3, 1.2); g.fillStyle = '#4a4430'; g.fill(); outline(g, 0.8);
      roundRect(g, 7, 2.8, 22, 1.8, 0.7); g.fillStyle = m; g.fill(); outline(g, 0.6);
      roundRect(g, 2, 0.6, 9, 2.4, 1.1); g.fillStyle = '#151616'; g.fill();                          // scope
      ellipse(g, 10.6, 1.8, 0.9, 1.1); g.fillStyle = '#5fb6ff'; g.fill();
      break;
    case 'launcher':
      roundRect(g, -13, 3, 36, 5.4, 2.6); {
        const gr = g.createLinearGradient(0, 3, 0, 8.4); gr.addColorStop(0, '#7c8a48'); gr.addColorStop(0.5, '#56632f'); gr.addColorStop(1, '#2f3818');
        g.fillStyle = gr; g.fill(); outline(g, 0.9);
      }
      g.fillStyle = '#1d1f15'; g.fillRect(-13.5, 3.3, 2.4, 4.8); g.fillRect(21.5, 3.3, 2, 4.8);
      g.fillStyle = '#2a2d2e'; g.fillRect(4, 1.6, 4, 2);                                                 // sight
      break;
    case 'flamer':
      roundRect(g, 0, 2.2, 12, 3.2, 1.3); g.fillStyle = shade(m, 0.15); g.fill(); outline(g, 0.8);
      roundRect(g, 11, 2.6, 8, 2.4, 0.8); g.fillStyle = '#3a3a36'; g.fill(); outline(g, 0.7);
      ellipse(g, 19.5, 3.8, 1.2, 1.6); g.fillStyle = '#ff9a3a'; g.fill();                               // pilot light
      g.strokeStyle = '#222'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 4); g.quadraticCurveTo(-5, 7, -9, 4); g.stroke(); // hose
      break;
  }
}

function drawPack(g, kind, U, rnd) {
  switch (kind) {
    case 'backpack':
      roundRect(g, -12, -6, 8, 12, 2.5); radialLit(g, -8, 0, 7, U.gear, 0.25, -0.4); outline(g);
      g.fillStyle = shade(U.gear, -0.25); g.fillRect(-11.5, -1, 7, 1.2);
      roundRect(g, -14, -4, 3, 8, 1.4); g.fillStyle = '#3a3420'; g.fill();                              // bedroll
      break;
    case 'ammo':
      roundRect(g, -13, -7, 9, 14, 2); radialLit(g, -8, 0, 8, '#4c4a2a', 0.2, -0.4); outline(g);
      g.fillStyle = '#c9a548'; for (let i = 0; i < 4; i++) g.fillRect(-12, -5 + i * 3, 7, 0.9);
      break;
    case 'rockets':
      for (let i = 0; i < 2; i++) {
        roundRect(g, -14, -6 + i * 5, 10, 3.6, 1.8); g.fillStyle = '#5b6a30'; g.fill(); outline(g, 0.7);
        ellipse(g, -4, -4.2 + i * 5, 1.8, 1.8); g.fillStyle = '#8a2a1e'; g.fill();
      }
      break;
    case 'medbag':
      roundRect(g, -12, -6, 8, 12, 2); radialLit(g, -8, 0, 7, '#e8e6dc', 0.15, -0.35); outline(g);
      g.fillStyle = '#2f8a3a'; g.fillRect(-9.2, -3.5, 2.4, 7); g.fillRect(-11.6, -1.2, 7.2, 2.4);
      break;
    case 'tanks':
      for (let i = -1; i <= 1; i += 2) {
        roundRect(g, -14, i * 4.6 - 3.2, 10, 6.4, 3.2); {
          const gr = g.createLinearGradient(0, i * 4.6 - 3.2, 0, i * 4.6 + 3.2); gr.addColorStop(0, '#d9c27a'); gr.addColorStop(0.5, '#9f8640'); gr.addColorStop(1, '#5a4a20');
          g.fillStyle = gr; g.fill(); outline(g, 0.8);
        }
      }
      g.fillStyle = '#2a2a26'; g.fillRect(-6, -1, 2.5, 2);
      break;
    case 'reserve':
      roundRect(g, -11, -5.5, 7, 11, 2); radialLit(g, -7.5, 0, 6, shade(U.gear, -0.1), 0.25, -0.4); outline(g);
      g.strokeStyle = '#1b1d12'; g.lineWidth = 1; g.beginPath(); g.moveTo(-10, -5); g.lineTo(-5, 5); g.moveTo(-10, 5); g.lineTo(-5, -5); g.stroke();
      break;
    case 'ghillie':
      for (let i = 0; i < 26; i++) {
        const a = rnd() * Math.PI * 2, r = 6 + rnd() * 6;
        g.strokeStyle = ['#4d5a26', '#6b7434', '#3a4419', '#8a8a4a'][i % 4];
        g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(Math.cos(a) * 4 - 3, Math.sin(a) * 6);
        g.lineTo(Math.cos(a) * r - 4, Math.sin(a) * r * 1.1); g.stroke();
      }
      break;
  }
}

function drawHead(g, kind, U, team, rnd) {
  const tc = TEAM_COLORS[team];
  const hx = 1.2;
  if (kind === 'boonie') {
    ellipse(g, hx, 0, 8.2, 8.2); radialLit(g, hx, 0, 8.2, shade(U.base, -0.05), 0.25, -0.4); outline(g, 0.9);
    ellipse(g, hx, 0, 4.8, 4.8); radialLit(g, hx, 0, 4.8, U.base, 0.35, -0.3); outline(g, 0.6);
    g.strokeStyle = tc.main; g.lineWidth = 1.6; g.beginPath(); g.arc(hx, 0, 5.4, Math.PI * 0.55, Math.PI * 1.45); g.stroke();
    return;
  }
  // helmet
  ellipse(g, hx, 0, 6.6, 6.4);
  radialLit(g, hx, 0, 6.6, kind === 'medic' ? '#d9d6c8' : shade(U.base, 0.05), 0.4, -0.45);
  outline(g, 1);
  if (kind !== 'medic') {
    g.save(); ellipse(g, hx, 0, 6.6, 6.4); g.clip();
    for (let i = 0; i < 7; i++) { g.fillStyle = U.camo[i % U.camo.length]; ellipse(g, hx - 5 + rnd() * 10, -5 + rnd() * 10, 1.4 + rnd() * 1.8, 1 + rnd() * 1.4, rnd() * 3); g.fill(); }
    g.restore();
  }
  if (kind === 'para') {
    g.strokeStyle = 'rgba(20,24,12,0.6)'; g.lineWidth = 0.6;
    for (let i = -4; i <= 4; i += 2) { g.beginPath(); g.moveTo(hx + i, -6); g.lineTo(hx + i, 6); g.stroke(); g.beginPath(); g.moveTo(hx - 6, i); g.lineTo(hx + 6, i); g.stroke(); }
  }
  // team band
  g.strokeStyle = tc.main; g.lineWidth = 2.2;
  g.beginPath(); g.arc(hx, 0, 5.2, Math.PI * 0.62, Math.PI * 1.38); g.stroke();
  if (kind === 'medic') { g.fillStyle = '#2f8a3a'; g.fillRect(hx - 1, -3, 2, 6); g.fillRect(hx - 3, -1, 6, 2); g.strokeStyle = tc.main; g.lineWidth = 1.2; g.beginPath(); g.arc(hx, 0, 6, -0.6, 0.6); g.stroke(); }
  if (kind === 'gasmask') {
    ellipse(g, hx + 5.2, 0, 2.6, 3.4); g.fillStyle = '#2b2d2a'; g.fill(); outline(g, 0.6);
    ellipse(g, hx + 7.4, 0, 1.4, 1.6); g.fillStyle = '#4a4d48'; g.fill();
  }
  // specular highlight
  ellipse(g, hx - 2.2, -2.4, 2.2, 1.4, -0.6); g.fillStyle = 'rgba(255,255,240,0.28)'; g.fill();
}

// pose: { phase (0..1 walk), stride (0..1), reload (bool), dead (0..1) }
function drawSoldier(g, type, team, pose, seed) {
  const T = INFANTRY_TYPES[type];
  const U = UNIFORMS[team];
  const rnd = artRng(seed);
  const ph = pose.phase * Math.PI * 2;
  const stride = (pose.stride ?? 1) * 7.5;
  const lf = Math.sin(ph) * stride, rf = -Math.sin(ph) * stride;
  const sway = Math.sin(ph) * 0.06;

  if (pose.dead) {
    drawCorpse(g, T, U, team, pose.dead, rnd);
    return;
  }
  // legs
  for (const [fy, fx] of [[-4.6, lf], [4.6, rf]]) {
    g.strokeStyle = shade(U.base, -0.25); g.lineWidth = 4.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-1, fy * 0.9); g.lineTo(fx, fy); g.stroke();
    ellipse(g, fx + 1.2, fy, 3.3, 2.2); g.fillStyle = U.boot; g.fill(); outline(g, 0.6);
  }
  g.save();
  g.rotate(sway);
  drawPack(g, T.pack, U, rnd);
  // torso (uniform + plate carrier)
  const bw = T.bulky ? 11.5 : 10.5;
  ellipse(g, 0, 0, 6.6, bw);
  radialLit(g, 0, 0, bw, U.base, 0.3, -0.45);
  camo(g, { x: -7, y: -bw, w: 14, h: bw * 2 }, U.camo, rnd, 10, 0.18);
  ellipse(g, 0, 0, 6.6, bw); outline(g, 1.1);
  roundRect(g, -4.2, -bw * 0.62, 8.6, bw * 1.24, 2.6);
  radialLit(g, 0, 0, bw, U.gear, 0.2, -0.45); outline(g, 0.8);
  g.fillStyle = shade(U.gear, -0.3);
  for (let i = -1; i <= 1; i++) { roundRect(g, 2.4, i * 3.4 - 1.3, 2.4, 2.6, 0.6); g.fill(); }
  // shoulders patches with team color
  const tc = TEAM_COLORS[team];
  for (const sy of [-1, 1]) { ellipse(g, -0.8, sy * (bw - 1.8), 3, 2.1); g.fillStyle = tc.main; g.fill(); g.strokeStyle = tc.dark; g.lineWidth = 0.7; g.stroke(); }

  // weapon & arms
  g.save();
  if (pose.reload) { g.translate(4, 3); g.rotate(-0.55); g.translate(-4, -3); }
  if (T.weapon === 'launcher') {
    drawWeapon(g, 'launcher', U);
    armLine(g, U, 0, bw - 2, 4, 6.5); armLine(g, U, 0, -bw + 2, 9, 4.6);
    hand(g, U, 4, 6.5); hand(g, U, 9, 4.6);
  } else {
    drawWeapon(g, T.weapon, U);
    const grip = T.weapon === 'pistol' ? [8, 3.4] : [5, 4];
    const fore = T.weapon === 'pistol' ? [8.5, 2.6] : T.weapon === 'mg' ? [12, 3.8] : T.weapon === 'sniper' ? [13, 3.4] : [12, 3.6];
    armLine(g, U, -0.5, bw - 2, grip[0], grip[1]);
    if (pose.reload) armLine(g, U, -0.5, -bw + 2, 5.5, 6.5); else armLine(g, U, -0.5, -bw + 2, fore[0], fore[1]);
    hand(g, U, grip[0], grip[1]);
    if (pose.reload) hand(g, U, 5.5, 6.5); else hand(g, U, fore[0], fore[1]);
  }
  g.restore();
  drawHead(g, T.head, U, team, rnd);
  g.restore();
}

function armLine(g, U, sx, sy, hx, hy) {
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(12,14,8,0.8)'; g.lineWidth = 4.6;
  g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + hx) / 2 - 1, (sy + hy) / 2 + (sy - hy) * 0.18, hx, hy); g.stroke();
  g.strokeStyle = shade(U.base, 0.05); g.lineWidth = 3.2;
  g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + hx) / 2 - 1, (sy + hy) / 2 + (sy - hy) * 0.18, hx, hy); g.stroke();
}
function hand(g, U, x, y) { ellipse(g, x, y, 1.9, 1.9); radialLit(g, x, y, 1.9, '#3a3324', 0.3, -0.3); }

function drawCorpse(g, T, U, team, k, rnd) {
  // k: 0.33 stagger, 0.66 falling, 1 down
  const tilt = k * 0.5;
  g.save();
  g.rotate(tilt);
  const stretch = 1 + k * 0.45;
  // legs extended behind
  for (const fy of [-3.8, 3.8]) {
    g.strokeStyle = shade(U.base, -0.3); g.lineWidth = 4.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-2, fy * 0.8); g.lineTo(-2 - 9 * k, fy * (1 + k * 0.3)); g.stroke();
    ellipse(g, -3 - 9 * k, fy * (1 + k * 0.3), 2.2, 3); g.fillStyle = U.boot; g.fill();
  }
  ellipse(g, 0, 0, 6.6 * stretch * 0.8, 10.5);
  radialLit(g, 0, 0, 10.5, shade(U.base, -0.12), 0.2, -0.5);
  camo(g, { x: -8, y: -11, w: 16, h: 22 }, U.camo.map((c) => shade(c, -0.15)), rnd, 8, 0.18);
  ellipse(g, 0, 0, 6.6 * stretch * 0.8, 10.5); outline(g);
  // arms splayed
  for (const s of [-1, 1]) {
    g.strokeStyle = shade(U.base, -0.15); g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(0, s * 9); g.lineTo(5 + 3 * k, s * (12 + 4 * k)); g.stroke();
  }
  // helmet rolls off a little
  const hx = 7 + k * 4, hy = k * 3;
  ellipse(g, hx, hy, 6, 5.8); radialLit(g, hx, hy, 6, shade(U.base, -0.05), 0.3, -0.5); outline(g, 0.8);
  g.restore();
  // dropped weapon
  if (k > 0.5) { g.save(); g.translate(-2, 12); g.rotate(0.9); g.globalAlpha = 0.9; drawWeapon(g, T.weapon === 'launcher' ? 'launcher' : T.weapon, U); g.restore(); }
}

// Builds frames: walk[8], reload, death[3]
export function buildInfantrySheet(type, team) {
  const T = INFANTRY_TYPES[type];
  const size = Math.ceil(SZ * T.scale * ART_SCALE);
  const seed = 1000 + team * 77 + Object.keys(INFANTRY_TYPES).indexOf(type) * 13;
  const frame = (pose) => {
    const { c, g } = makeCanvas(size, size);
    g.translate(size / 2, size / 2);
    g.scale(ART_SCALE * T.scale, ART_SCALE * T.scale);
    drawSoldier(g, type, team, pose, seed);
    return c;
  };
  const walk = [];
  for (let i = 0; i < 8; i++) walk.push(frame({ phase: i / 8, stride: 1 }));
  const idle = frame({ phase: 0, stride: 0 });
  const reload = frame({ phase: 0, stride: 0, reload: true });
  const death = [frame({ dead: 0.25 }), frame({ dead: 0.6 }), frame({ dead: 1 })];
  return { walk, idle, reload, death, size: size / ART_SCALE, scale: T.scale };
}
