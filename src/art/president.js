// The President: a fully procedural, smoothly animated character standing on top of each HQ.
// Drawn every frame with interpolated poses (no stiff frame-by-frame animation).
import { ellipse, roundRect, shade } from './paint.js';
import { lerp } from '../core/math.js';

export const LEADERS = [
  { name: 'President Hale', suit: '#1f2f52', tie: '#c7302a', hair: '#d9d9d4', skin: '#e9b896', cap: false, glasses: false, mustache: false, pin: '#3f8cff' },
  { name: 'General Varkov', suit: '#262624', tie: '#8a1b16', hair: '#2a2420', skin: '#d9a582', cap: true, glasses: true, mustache: true, pin: '#ff4b3e' },
];

const LINES = {
  idle: ['Steady, troops.', 'Hold the line!', 'Nice weather for war.', 'Where is my coffee?', 'Stay sharp!'],
  alert: ['FIRE!', 'Light \'em up!', 'Enemy contact!', 'Not on my watch!', 'Open fire!'],
  angry: ['HOW DARE YOU!', 'My HQ!', 'Unacceptable!', 'That\'s it!', 'Grrr!'],
  shock: ['Noooo!', 'Our tower!', 'Impossible!', 'Call the generals!'],
  cheer: ['HA HA!', 'Victory is near!', 'Excellent!', 'Boom! Take that!', 'Outstanding!'],
  win: ['VICTORY!', 'Mission accomplished!', 'Medals for everyone!'],
  lose: ['I\'ll be back!', 'Retreat!', 'Get me out of here!'],
  activate: ['HQ defenses ONLINE!', 'Man the big gun!', 'Activate the turret!'],
};

const POSES = {
  idle: { la: [0.15, 0.25], ra: [0.12, 0.3], lean: 0, crouch: 0, expr: 'neutral' },
  alert: { la: [0.2, 0.3], ra: [2.3, 0.15], lean: 0.08, crouch: 0, expr: 'shout' },
  angry: { la: [1.9, 1.9], ra: [1.9, 1.9], lean: 0.05, crouch: 0, expr: 'angry' },
  shock: { la: [2.7, 2.2], ra: [2.7, 2.2], lean: -0.05, crouch: 0.15, expr: 'shock' },
  cheer: { la: [2.8, 0.2], ra: [2.8, 0.2], lean: 0, crouch: 0, expr: 'happy' },
  duck: { la: [2.5, 2.4], ra: [2.5, 2.4], lean: 0, crouch: 0.55, expr: 'shock' },
  salute: { la: [0.15, 0.25], ra: [2.0, 2.6], lean: 0, crouch: 0, expr: 'neutral' },
};

export class President {
  constructor(team) {
    this.team = team;
    this.L = LEADERS[team];
    this.state = 'idle';
    this.stateT = 0;
    this.t = Math.random() * 10;
    this.pose = { la: [0.15, 0.25], ra: [0.12, 0.3], lean: 0, crouch: 0, look: 0, jump: 0 };
    this.expr = 'neutral';
    this.bubble = null;      // { text, t }
    this.lookTimer = 2;
    this.lookTarget = 0;
    this.pointAngle = 0;
    this.ejected = false;
    this.ejectT = 0;
    this.idleLineT = 8 + Math.random() * 10;
  }

  say(kind, force = false) {
    if (this.bubble && !force && this.bubble.t < 1.6) return;
    const arr = LINES[kind];
    this.bubble = { text: arr[Math.floor(Math.random() * arr.length)], t: 0, life: 2.4 };
  }

  set(state, dur = 1.6, line = null) {
    if (this.ejected) return;
    const prio = { idle: 0, salute: 0, alert: 1, cheer: 2, angry: 2, shock: 3, duck: 3 };
    if (this.stateT > 0 && (prio[state] ?? 0) < (prio[this.state] ?? 0)) return;
    this.state = state;
    this.stateT = dur;
    if (line) this.say(line, prio[state] >= 2);
  }

  eject() { this.ejected = true; this.ejectT = 0; this.say('lose', true); }

  update(dt, ctx) {
    // ctx: { alertTarget: {dx,dy}|null, winning }
    this.t += dt;
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > this.bubble.life) this.bubble = null; }
    if (this.ejected) { this.ejectT += dt; return; }
    if (this.stateT > 0) { this.stateT -= dt; if (this.stateT <= 0) this.state = 'idle'; }
    if (this.state === 'idle' && ctx && ctx.alertTarget) { this.state = 'alert'; this.stateT = 0.5; }
    if (ctx && ctx.alertTarget) this.pointAngle = Math.atan2(ctx.alertTarget.dy, ctx.alertTarget.dx);

    this.lookTimer -= dt;
    if (this.lookTimer <= 0) { this.lookTimer = 1.5 + Math.random() * 3; this.lookTarget = (Math.random() - 0.5) * 1.6; }
    if (this.state === 'idle') {
      this.idleLineT -= dt;
      if (this.idleLineT <= 0) { this.idleLineT = 14 + Math.random() * 16; this.say('idle'); if (Math.random() < 0.4) { this.state = 'salute'; this.stateT = 1.4; } }
    }
    const P = POSES[this.state] || POSES.idle;
    const k = 1 - Math.pow(0.0005, dt); // smooth exponential approach
    const t = this.t;
    let la = P.la.slice(), ra = P.ra.slice();
    let jump = 0, look = this.lookTarget;
    switch (this.state) {
      case 'idle': la[0] += Math.sin(t * 1.3) * 0.05; ra[0] += Math.sin(t * 1.1 + 1) * 0.05; break;
      case 'alert': {
        // point toward the threat (screen space: dx>0 -> right)
        const side = Math.cos(this.pointAngle) >= 0 ? 1 : -1;
        look = side * 0.6;
        if (side > 0) { ra = [2.0 + Math.sin(t * 9) * 0.08, 0.1]; la = [0.3, 0.6]; } else { la = [2.0 + Math.sin(t * 9) * 0.08, 0.1]; ra = [0.3, 0.6]; }
        break;
      }
      case 'angry': la[0] += Math.sin(t * 18) * 0.25; ra[0] += Math.sin(t * 18 + 1.5) * 0.25; jump = Math.abs(Math.sin(t * 9)) * 1.5; look = Math.sin(t * 5) * 0.3; break;
      case 'cheer': la[0] += Math.sin(t * 10) * 0.2; ra[0] += Math.sin(t * 10 + 1) * 0.2; jump = Math.abs(Math.sin(t * 7)) * 5; look = 0; break;
      case 'shock': look = Math.sin(t * 14) * 0.15; break;
      case 'duck': look = 0; break;
    }
    const p = this.pose;
    p.la[0] = lerp(p.la[0], la[0], k); p.la[1] = lerp(p.la[1], la[1], k);
    p.ra[0] = lerp(p.ra[0], ra[0], k); p.ra[1] = lerp(p.ra[1], ra[1], k);
    p.lean = lerp(p.lean, P.lean, k);
    p.crouch = lerp(p.crouch, P.crouch, k);
    p.look = lerp(p.look, look, 1 - Math.pow(0.002, dt));
    p.jump = jump > p.jump ? jump : lerp(p.jump, jump, k);
    this.expr = P.expr;
  }

  // Draw with origin at the podium standing point (feet hidden behind parapet).
  draw(g, x, y, scale = 1) {
    g.save();
    g.translate(x, y);
    if (this.ejected) {
      const e = this.ejectT;
      g.translate(Math.sin(e * 3) * 14 * e, -e * 160 + e * e * 30);
      g.rotate(e * 7);
      g.globalAlpha = Math.max(0, 1 - e / 2.2);
    }
    g.scale(scale, scale);
    const L = this.L, p = this.pose;
    const breathe = Math.sin(this.t * 2.2) * 0.6;
    const bodyY = p.crouch * 14 - p.jump + breathe * 0.4;
    g.translate(0, bodyY);
    g.rotate(p.lean * (p.look >= 0 ? 1 : -1));

    // back arm behind torso when raised high? draw arms after torso for clarity
    // torso (suit jacket)
    g.beginPath();
    g.moveTo(-11, -27); g.quadraticCurveTo(0, -30, 11, -27);
    g.lineTo(9, -2); g.lineTo(-9, -2); g.closePath();
    const gr = g.createLinearGradient(-11, -30, 11, 0);
    gr.addColorStop(0, shade(L.suit, 0.35)); gr.addColorStop(0.5, L.suit); gr.addColorStop(1, shade(L.suit, -0.4));
    g.fillStyle = gr; g.fill(); g.strokeStyle = '#0b0d14'; g.lineWidth = 1; g.stroke();
    // shirt + tie
    g.beginPath(); g.moveTo(-4.5, -28); g.lineTo(4.5, -28); g.lineTo(0, -15); g.closePath(); g.fillStyle = '#f2f0ea'; g.fill();
    g.beginPath(); g.moveTo(-1.4, -27); g.lineTo(1.4, -27); g.lineTo(2, -18); g.lineTo(0, -15.5); g.lineTo(-2, -18); g.closePath(); g.fillStyle = L.tie; g.fill();
    // lapels
    g.strokeStyle = shade(L.suit, -0.5); g.lineWidth = 1;
    g.beginPath(); g.moveTo(-4.5, -28); g.lineTo(-1, -14); g.lineTo(-6, -21); g.stroke();
    g.beginPath(); g.moveTo(4.5, -28); g.lineTo(1, -14); g.lineTo(6, -21); g.stroke();
    // buttons + pin / medals
    g.fillStyle = '#c9a548'; ellipse(g, 0, -10, 0.9, 0.9); g.fill(); ellipse(g, 0, -6, 0.9, 0.9); g.fill();
    if (L.cap) { for (let i = 0; i < 3; i++) { g.fillStyle = ['#d9b25a', '#c7302a', '#3f8cff'][i]; g.fillRect(-9 + i * 2.4, -23, 2, 3); } }
    else { ellipse(g, -6.5, -22, 1.3, 1.3); g.fillStyle = L.pin; g.fill(); }

    // arms
    this.drawArm(g, -1, p.la, L);
    this.drawArm(g, 1, p.ra, L);

    // neck + head
    const lx = p.look * 2.4;
    g.fillStyle = shade(L.skin, -0.15); g.fillRect(-2.6, -32, 5.2, 4);
    g.save();
    g.translate(lx * 0.4, -39);
    // ears
    ellipse(g, -7.4 + lx * 0.3, 0.5, 1.6, 2.4); g.fillStyle = shade(L.skin, -0.1); g.fill();
    ellipse(g, 7.4 + lx * 0.3, 0.5, 1.6, 2.4); g.fill();
    // face
    ellipse(g, 0, 0, 7.4, 8.6);
    const fg = g.createRadialGradient(-2, -3, 1, 0, 0, 10);
    const angry = this.expr === 'angry' || this.expr === 'shout';
    const skin = angry ? shade(L.skin, -0.02).replace(/^#/, '#') : L.skin;
    fg.addColorStop(0, shade(skin, 0.25)); fg.addColorStop(1, shade(skin, -0.2));
    g.fillStyle = fg; g.fill(); g.strokeStyle = 'rgba(60,30,20,0.6)'; g.lineWidth = 0.8; g.stroke();
    if (angry) { ellipse(g, 0, 1, 7, 7.5); g.fillStyle = 'rgba(220,40,30,' + (0.25 + Math.sin(this.t * 10) * 0.08) + ')'; g.fill(); }
    // hair / cap
    if (L.cap) {
      g.beginPath(); g.ellipse(0, -6.2, 8.6, 3.6, 0, Math.PI, 0); g.fillStyle = '#2f3a24'; g.fill();
      roundRect(g, -8.6, -7, 17.2, 3.2, 1.4); g.fillStyle = '#1f2617'; g.fill();
      g.beginPath(); g.ellipse(lx * 0.5, -4.6, 7.4, 1.8, 0, 0, Math.PI); g.fillStyle = '#111'; g.fill();
      ellipse(g, lx * 0.3, -8, 1.8, 1.4); g.fillStyle = '#d9b25a'; g.fill();
    } else {
      g.beginPath(); g.moveTo(-7.6, -1); g.quadraticCurveTo(-8.4, -9.5, 0, -9.6); g.quadraticCurveTo(8.6, -9.4, 7.6, -1);
      g.quadraticCurveTo(6.2, -6, 1, -6.4); g.quadraticCurveTo(-5, -6.6, -7.6, -1); g.closePath();
      const hg = g.createLinearGradient(0, -10, 0, -2); hg.addColorStop(0, shade(L.hair, 0.2)); hg.addColorStop(1, shade(L.hair, -0.25));
      g.fillStyle = hg; g.fill();
    }
    this.drawFace(g, lx, L);
    g.restore();
    g.restore();

    if (this.bubble) this.drawBubble(g, x, y - 58 * scale, this.bubble);
  }

  drawArm(g, side, [sh, el], L) {
    // sh: shoulder raise angle (0 = down, PI = straight up). el: elbow bend.
    const sx = side * 10.5, sy = -25.5;
    const a1 = Math.PI / 2 - side * sh;            // down is +y
    const ux = sx + Math.cos(a1) * 9.5 * (side > 0 ? 1 : 1), uy = sy + Math.sin(a1) * 9.5;
    const a2 = a1 - side * el;
    const hx = ux + Math.cos(a2) * 8.5, hy = uy + Math.sin(a2) * 8.5;
    g.lineCap = 'round';
    g.strokeStyle = '#0b0d14'; g.lineWidth = 6.2;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(ux, uy); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = shade(L.suit, 0.12); g.lineWidth = 4.6;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(ux, uy); g.lineTo(hx, hy); g.stroke();
    g.fillStyle = '#f2f0ea'; ellipse(g, hx - Math.cos(a2) * 0.8, hy - Math.sin(a2) * 0.8, 2.2, 2.2); g.fill();
    ellipse(g, hx + Math.cos(a2) * 1.2, hy + Math.sin(a2) * 1.2, 2.5, 2.5); g.fillStyle = L.skin; g.fill();
    g.strokeStyle = 'rgba(60,30,20,0.6)'; g.lineWidth = 0.6; g.stroke();
  }

  drawFace(g, lx, L) {
    const e = this.expr;
    const ex = lx;
    // eyebrows
    g.strokeStyle = L.cap ? '#1a1410' : shade(L.hair, -0.35); g.lineWidth = 1.5; g.lineCap = 'round';
    const browTilt = e === 'angry' || e === 'shout' ? 1.6 : e === 'shock' ? -1.4 : e === 'happy' ? -0.5 : 0;
    const browY = e === 'shock' ? -4.6 : -3.4;
    g.beginPath(); g.moveTo(-5 + ex, browY - browTilt * 0.3); g.lineTo(-1.6 + ex, browY + browTilt * 0.6); g.stroke();
    g.beginPath(); g.moveTo(5 + ex, browY - browTilt * 0.3); g.lineTo(1.6 + ex, browY + browTilt * 0.6); g.stroke();
    // eyes
    if (L.glasses) {
      roundRect(g, -5.6 + ex, -2.4, 4.6, 3, 1.2); g.fillStyle = '#0d0f12'; g.fill();
      roundRect(g, 1 + ex, -2.4, 4.6, 3, 1.2); g.fill();
      g.strokeStyle = '#0d0f12'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-1 + ex, -1.4); g.lineTo(1 + ex, -1.4); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-4.8 + ex, -2, 1.4, 0.8); g.fillRect(1.8 + ex, -2, 1.4, 0.8);
    } else {
      const blink = (this.t % 4.2) < 0.12;
      for (const s of [-1, 1]) {
        const cx = s * 3.2 + ex;
        if (blink) { g.strokeStyle = '#2a1a12'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(cx - 1.4, -1); g.lineTo(cx + 1.4, -1); g.stroke(); continue; }
        const r = e === 'shock' ? 2 : 1.6;
        ellipse(g, cx, -1, r, r * 0.9); g.fillStyle = '#fff'; g.fill();
        ellipse(g, cx + lx * 0.4, -0.9, 0.9, 0.9); g.fillStyle = '#1a1a1a'; g.fill();
      }
    }
    // nose
    g.strokeStyle = 'rgba(120,60,40,0.7)'; g.lineWidth = 0.9;
    g.beginPath(); g.moveTo(ex * 1.1, -0.5); g.lineTo(ex * 1.2 + 0.9, 2.4); g.lineTo(ex * 1.1 - 0.4, 2.8); g.stroke();
    // mustache
    if (L.mustache) { g.fillStyle = '#1a1410'; g.beginPath(); g.ellipse(ex - 1.8, 4.1, 2.4, 1.1, 0.2, 0, Math.PI * 2); g.ellipse(ex + 1.8, 4.1, 2.4, 1.1, -0.2, 0, Math.PI * 2); g.fill(); }
    // mouth
    const my = 5.4;
    g.fillStyle = '#5a1810'; g.strokeStyle = '#5a1810'; g.lineWidth = 1;
    if (e === 'shout' || e === 'angry') {
      const o = 1.8 + Math.abs(Math.sin(this.t * 14)) * 1.4;
      ellipse(g, ex, my + 0.4, 2.6, o); g.fill();
      g.fillStyle = '#fff'; g.fillRect(ex - 2, my - o + 0.6, 4, 0.9);
    } else if (e === 'shock') {
      ellipse(g, ex, my + 0.5, 1.6, 2.4); g.fill();
    } else if (e === 'happy') {
      g.beginPath(); g.moveTo(ex - 3.4, my - 0.6); g.quadraticCurveTo(ex, my + 4.4, ex + 3.4, my - 0.6); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.fillRect(ex - 2.6, my - 0.4, 5.2, 1);
    } else {
      g.beginPath(); g.moveTo(ex - 2.6, my); g.quadraticCurveTo(ex, my + 1.2, ex + 2.6, my - 0.2); g.stroke();
    }
  }

  drawBubble(g, x, y, b) {
    const a = Math.min(1, b.t * 6, (b.life - b.t) * 3);
    if (a <= 0) return;
    const pop = b.t < 0.15 ? 0.6 + (b.t / 0.15) * 0.4 : 1;
    g.save();
    g.globalAlpha = a;
    g.translate(x, y);
    g.scale(pop, pop);
    g.font = '13px Russo, sans-serif';
    const w = Math.max(40, g.measureText(b.text).width + 16), h = 22;
    g.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(g, -w / 2 + 2, -h + 2, w, h, 8); g.fill();
    g.fillStyle = '#fbf8ec'; roundRect(g, -w / 2, -h, w, h, 8); g.fill();
    g.beginPath(); g.moveTo(-5, -1); g.lineTo(5, -1); g.lineTo(0, 7); g.closePath(); g.fill();
    g.strokeStyle = '#2a2a22'; g.lineWidth = 1.5; roundRect(g, -w / 2, -h, w, h, 8); g.stroke();
    g.fillStyle = '#1d1f18'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(b.text, 0, -h / 2 + 1);
    g.restore();
  }
}
