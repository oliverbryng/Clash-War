// Collectible card art: framed illustrations rendered from the unit sprites with dramatic lighting.
import { makeCanvas, ART_SCALE, roundRect, ellipse, litFill, artRng, shade } from './paint.js';
import { pattern } from './textures.js';
import { CARDS, RARITY } from '../data/cards.js';
import { UNITS } from '../data/units.js';
import { FONT_TITLE, FONT_UI } from '../core/config.js';

export const CARD_W = 120, CARD_H = 150;

export async function buildAllCards(ASSETS) {
  for (const id of Object.keys(CARDS)) ASSETS.cards[id] = buildCard(ASSETS, CARDS[id]);
}

function buildCard(ASSETS, card) {
  const W = CARD_W, H = CARD_H;
  const { c, g } = makeCanvas(W * ART_SCALE, H * ART_SCALE);
  g.scale(ART_SCALE, ART_SCALE);
  g.lineJoin = 'round';
  const R = RARITY[card.rarity];
  // outer frame
  roundRect(g, 0, 0, W, H, 11);
  const fg = g.createLinearGradient(0, 0, W, H);
  fg.addColorStop(0, shade(R.frame[0], 0.3)); fg.addColorStop(0.35, R.frame[0]); fg.addColorStop(0.65, R.frame[1]); fg.addColorStop(1, shade(R.frame[1], -0.3));
  g.fillStyle = fg; g.fill();
  roundRect(g, 0.75, 0.75, W - 1.5, H - 1.5, 10.5); g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 1.5; g.stroke();
  roundRect(g, 3, 3, W - 6, H - 6, 9); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.stroke();
  // inner plate
  roundRect(g, 5, 5, W - 10, H - 10, 8); g.fillStyle = '#16190f'; g.fill();
  // art window
  const ax = 7, ay = 7, aw = W - 14, ah = 104;
  g.save();
  roundRect(g, ax, ay, aw, ah, 7); g.clip();
  drawBackdrop(g, card, ax, ay, aw, ah);
  drawSubject(g, ASSETS, card, ax + aw / 2, ay + ah / 2 + 4);
  // dramatic light + vignette
  const lg = g.createRadialGradient(ax + aw * 0.3, ay + ah * 0.2, 5, ax + aw / 2, ay + ah / 2, aw * 0.8);
  lg.addColorStop(0, 'rgba(255,240,200,0.18)'); lg.addColorStop(0.6, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = lg; g.fillRect(ax, ay, aw, ah);
  g.restore();
  roundRect(g, ax, ay, aw, ah, 7); g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = 1.5; g.stroke();
  // corner rivets
  for (const [x, y] of [[9, ay + ah - 4], [W - 9, ay + ah - 4]]) { ellipse(g, x, y, 1.6, 1.6); g.fillStyle = '#c9ced0'; g.fill(); }
  // name plate
  const ny = ay + ah + 3;
  roundRect(g, 7, ny, W - 14, H - ny - 7, 5);
  const ng = g.createLinearGradient(0, ny, 0, H - 7); ng.addColorStop(0, '#3a3f2a'); ng.addColorStop(1, '#1d2014');
  g.fillStyle = ng; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 1; g.stroke();
  let fs = 14;
  g.font = `${fs}px ${FONT_UI}`;
  while (g.measureText(card.name).width > W - 22 && fs > 8) { fs -= 0.5; g.font = `${fs}px ${FONT_UI}`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillText(card.name, W / 2 + 1, ny + (H - ny - 7) / 2 + 1.5);
  g.fillStyle = '#f4ecd0'; g.fillText(card.name, W / 2, ny + (H - ny - 7) / 2 + 0.5);
  // type tag top-right
  const tag = card.type === 'spell' ? 'SPELL' : card.type === 'building' ? 'DEFENSE' : (UNITS[card.unit]?.flying ? 'AIR' : UNITS[card.unit]?.kind === 'vehicle' ? 'ARMOR' : 'INFANTRY');
  g.font = `7px ${FONT_UI}`;
  const tw = g.measureText(tag).width + 8;
  roundRect(g, W - 9 - tw, 10, tw, 11, 3); g.fillStyle = 'rgba(10,12,8,0.75)'; g.fill();
  g.fillStyle = R.glow; g.fillText(tag, W - 9 - tw / 2, 16);
  // elixir cost badge
  drawCostBadge(g, ASSETS, 17, 18, card.cost);
  return c;
}

export function drawCostBadge(g, ASSETS, x, y, cost, s = 1) {
  const ic = ASSETS.icons ? ASSETS.icons.elixir : null;
  g.save(); g.translate(x, y); g.scale(s, s);
  if (ic) g.drawImage(ic, -15, -16, 30, 30);
  else { ellipse(g, 0, 0, 12, 12); g.fillStyle = '#d63cff'; g.fill(); }
  g.font = `16px ${FONT_TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3.5; g.strokeStyle = '#2a0640'; g.strokeText(String(cost), 0, 2);
  g.fillStyle = '#fff'; g.fillText(String(cost), 0, 2);
  g.restore();
}

function drawBackdrop(g, card, x, y, w, h) {
  const u = card.unit ? UNITS[card.unit] : null;
  if (card.type === 'spell') {
    const k = card.spell.kind;
    const gr = g.createLinearGradient(0, y, 0, y + h);
    if (k === 'emp') { gr.addColorStop(0, '#0d2340'); gr.addColorStop(1, '#04101e'); }
    else { gr.addColorStop(0, '#5a1a0c'); gr.addColorStop(0.6, '#2a0e08'); gr.addColorStop(1, '#120604'); }
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    return;
  }
  if (u && u.flying) {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#5f7f9a'); gr.addColorStop(0.6, '#a9b8b8'); gr.addColorStop(1, '#d9c9a0');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    const rnd = artRng(card.name.length * 7);
    for (let i = 0; i < 6; i++) { ellipse(g, x + rnd() * w, y + rnd() * h * 0.7, 14 + rnd() * 20, 5 + rnd() * 6); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill(); }
    // distant ground
    g.fillStyle = 'rgba(60,70,40,0.6)'; g.fillRect(x, y + h * 0.82, w, h * 0.2);
    return;
  }
  g.fillStyle = pattern(g, card.type === 'building' ? 'concrete' : 'grass', 'woodland', 0.5);
  g.fillRect(x, y, w, h);
  if (u && u.kind === 'vehicle') { g.fillStyle = pattern(g, 'dirt', 'woodland', 0.5); g.globalAlpha = 0.8; g.fillRect(x + w * 0.2, y, w * 0.6, h); g.globalAlpha = 1; }
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, 'rgba(255,230,170,0.15)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}

function drawSubject(g, A, card, cx, cy) {
  const rnd = artRng(card.cost * 31 + card.name.length);
  const shadow = (x, y, r) => { g.save(); g.globalAlpha = 0.35; ellipse(g, x + 3, y + 4, r, r * 0.55); g.fillStyle = '#000'; g.fill(); g.restore(); };
  const drawInf = (type, x, y, s, a) => {
    const sh = A.infantry[type][0];
    shadow(x, y, 9 * s * sh.scale);
    g.save(); g.translate(x, y); g.rotate(a);
    const sz = sh.size * s;
    g.drawImage(sh.idle, -sz / 2, -sz / 2, sz, sz);
    g.restore();
  };
  if (card.type === 'spell') {
    const k = card.spell.kind;
    if (k === 'missile') {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const gr = g.createRadialGradient(cx + 18, cy + 26, 2, cx + 18, cy + 26, 40 - i * 10); gr.addColorStop(0, 'rgba(255,220,120,0.9)'); gr.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = gr; g.fillRect(cx - 60, cy - 60, 120, 120); }
      g.globalCompositeOperation = 'source-over';
      g.save(); g.translate(cx - 8, cy - 10); g.rotate(0.9);
      for (let i = 0; i < 8; i++) { ellipse(g, -30 - i * 7, 0, 6 + i * 1.5, 4 + i); g.fillStyle = `rgba(150,140,130,${0.5 - i * 0.05})`; g.fill(); }
      g.drawImage(A.missile, -45, -21, 90, 42);
      g.restore();
    } else if (k === 'airstrike') {
      for (let i = 0; i < 3; i++) {
        const ex = cx - 30 + i * 30, ey = cy + 26 - (i % 2) * 8;
        const gr = g.createRadialGradient(ex, ey, 2, ex, ey, 22); gr.addColorStop(0, 'rgba(255,240,170,1)'); gr.addColorStop(0.4, 'rgba(255,130,30,0.8)'); gr.addColorStop(1, 'rgba(120,20,0,0)');
        g.fillStyle = gr; g.fillRect(ex - 25, ey - 25, 50, 50);
      }
      g.save(); g.translate(cx, cy - 22); g.rotate(-0.25); g.drawImage(A.bomber.body, -50, -50, 100, 100); g.restore();
      for (let i = 0; i < 3; i++) { g.save(); g.translate(cx - 18 + i * 16, cy - 2 + i * 6); g.rotate(Math.PI / 2); g.drawImage(A.bomb, -10, -5, 20, 10); g.restore(); }
    } else if (k === 'emp') {
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 44); gr.addColorStop(0, 'rgba(230,250,255,1)'); gr.addColorStop(0.3, 'rgba(110,190,255,0.8)'); gr.addColorStop(1, 'rgba(20,80,200,0)');
      g.fillStyle = gr; g.fillRect(cx - 50, cy - 50, 100, 100);
      g.strokeStyle = '#dff4ff'; g.lineWidth = 1.6;
      for (let i = 0; i < 9; i++) {
        let a = (i / 9) * Math.PI * 2, x = cx, y = cy;
        g.beginPath(); g.moveTo(x, y);
        for (let k2 = 0; k2 < 6; k2++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * 8; y += Math.sin(a) * 8; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(160,220,255,0.6)'; g.lineWidth = 3; ellipse(g, cx, cy, 38, 30); g.stroke();
    }
    return;
  }
  if (card.group) {
    const pos = [[0, -16], [-26, 6], [26, 6], [0, 24]];
    card.group.forEach(([uid], i) => drawInf(UNITS[uid].sprite, cx + pos[i][0], cy + pos[i][1], 1.55, -Math.PI / 2 + 0.2));
    return;
  }
  const u = UNITS[card.unit];
  if (u.kind === 'infantry') {
    const n = card.formation.length;
    if (n === 1) drawInf(u.sprite, cx, cy + 4, 2.6, -Math.PI / 2 + 0.35);
    else {
      const sc = n >= 5 ? 1.45 : 1.75;
      const pts = n >= 5 ? [[0, -20], [-28, -2], [28, -2], [-14, 22], [14, 22]] : [[0, -14], [-26, 14], [26, 14]];
      pts.forEach(([ox, oy]) => drawInf(u.sprite, cx + ox, cy + oy, sc, -Math.PI / 2 + 0.25));
      if (card.airdrop) {
        // parachutes in the sky
        for (const [ox, oy] of [[-30, -34], [26, -38]]) {
          g.beginPath(); g.ellipse(cx + ox, cy + oy, 14, 7, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#9aa07a'; g.fill(); g.strokeStyle = '#222'; g.lineWidth = 1; g.stroke();
        }
      }
    }
  } else if (u.kind === 'vehicle' || u.kind === 'building') {
    const sh = A.vehicles[u.sprite][0];
    const s = u.id === 'battle_tank' || u.id === 'artillery' ? 0.95 : u.kind === 'building' ? 1.35 : 1.25;
    const a = u.kind === 'building' ? 0 : -Math.PI / 2 - 0.45;
    const box = sh.box * s;
    g.save(); g.translate(cx + 5, cy + 7); g.rotate(a); g.globalAlpha = 0.35; g.drawImage(sh.shadow, -box / 2, -box / 2, box, box); g.restore();
    g.save(); g.translate(cx, cy + 2); g.rotate(a);
    g.drawImage(sh.hull[0], -box / 2, -box / 2, box, box);
    g.translate(sh.turretOffset * s, 0);
    const ta = u.kind === 'building' ? -Math.PI / 2 - 0.5 : 0.25;
    g.rotate(ta);
    const bw = sh.barrelW * s;
    g.drawImage(sh.barrel, -bw / 2, -8 * s, bw, 16 * s);
    const tb = sh.turretBox * s;
    g.drawImage(sh.turret, -tb / 2, -tb / 2, tb, tb);
    g.restore();
  } else if (u.flying) {
    const sheet = u.id === 'attack_heli' ? A.heli[0] : u.id === 'fighter_jet' ? A.jet[0] : A.drone[0];
    const s = u.id === 'drone' ? 1.6 : u.id === 'fighter_jet' ? 1.25 : 1.15;
    const n = card.formation.length;
    const pts = n > 1 ? [[0, -16], [-26, 12], [26, 12]] : [[0, 0]];
    for (const [ox, oy] of pts) {
      g.save(); g.translate(cx + ox + 14, cy + oy + 26); g.rotate(-Math.PI / 2 - 0.3); g.globalAlpha = 0.25;
      g.drawImage(sheet.shadow, -sheet.w * s / 2, -sheet.h * s / 2, sheet.w * s, sheet.h * s); g.restore();
      g.save(); g.translate(cx + ox, cy + oy - 4); g.rotate(-Math.PI / 2 - 0.3);
      g.drawImage(sheet.body, -sheet.w * s / 2, -sheet.h * s / 2, sheet.w * s, sheet.h * s);
      if (u.id === 'attack_heli') { g.fillStyle = 'rgba(20,20,20,0.18)'; ellipse(g, 2 * s, 0, 34 * s, 34 * s); g.fill(); g.strokeStyle = 'rgba(20,20,20,0.6)'; g.lineWidth = 2.5; for (let i = 0; i < 2; i++) { const ra = 0.5 + i * Math.PI / 2; g.beginPath(); g.moveTo(2 * s - Math.cos(ra) * 34 * s, -Math.sin(ra) * 34 * s); g.lineTo(2 * s + Math.cos(ra) * 34 * s, Math.sin(ra) * 34 * s); g.stroke(); } }
      if (u.id === 'fighter_jet') { g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(-44 * s, 0, 1, -44 * s, 0, 14 * s); gr.addColorStop(0, 'rgba(255,230,150,1)'); gr.addColorStop(1, 'rgba(255,100,0,0)'); g.fillStyle = gr; g.fillRect(-60 * s, -14 * s, 30 * s, 28 * s); }
      g.restore();
    }
  }
}
