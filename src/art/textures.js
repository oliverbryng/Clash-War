// Procedural, tileable, hand-painted-looking textures generated from fractal noise.
import { makeCanvas, artRng, hexToRgb } from './paint.js';

// Tileable value noise
function makeNoise(period, rnd) {
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = sm(x - xi), yf = sm(y - yi);
    const x0 = ((xi % period) + period) % period, y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const a = grid[y0 * period + x0], b = grid[y0 * period + x1];
    const c = grid[y1 * period + x0], d = grid[y1 * period + x1];
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}

export function fbmField(size, seed, { baseFreq = 4, octaves = 5, gain = 0.5, warp = 0 } = {}) {
  const rnd = artRng(seed);
  const layers = [];
  for (let o = 0; o < octaves; o++) layers.push(makeNoise(baseFreq << o, rnd));
  const warpN = warp ? makeNoise(baseFreq, rnd) : null;
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let u = (x / size), v = (y / size);
      if (warpN) { const w = warpN(u * baseFreq, v * baseFreq) - 0.5; u += w * warp; v += w * warp * 0.8; }
      let amp = 1, sum = 0, norm = 0;
      for (let o = 0; o < octaves; o++) {
        const f = baseFreq << o;
        sum += layers[o](u * f, v * f) * amp;
        norm += amp;
        amp *= gain;
      }
      out[y * size + x] = sum / norm;
    }
  }
  return out;
}

// Map a noise field through a color ramp into a canvas.
export function rampTexture(size, field, stops, { contrast = 1.6, grain = 0, seed = 3 } = {}) {
  const { c, g } = makeCanvas(size, size);
  const img = g.createImageData(size, size);
  const cols = stops.map(([t, hex]) => [t, hexToRgb(hex)]);
  const rnd = artRng(seed);
  for (let i = 0; i < field.length; i++) {
    let t = (field[i] - 0.5) * contrast + 0.5;
    t = Math.max(0, Math.min(1, t));
    let k = 0;
    while (k < cols.length - 2 && t > cols[k + 1][0]) k++;
    const [t0, c0] = cols[k], [t1, c1] = cols[k + 1];
    const f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0 || 1)));
    const gn = grain ? (rnd() - 0.5) * grain : 0;
    img.data[i * 4] = c0[0] + (c1[0] - c0[0]) * f + gn;
    img.data[i * 4 + 1] = c0[1] + (c1[1] - c0[1]) * f + gn;
    img.data[i * 4 + 2] = c0[2] + (c1[2] - c0[2]) * f + gn;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export const BIOMES = {
  woodland: {
    grass: [[0, '#3c4a1f'], [0.35, '#55662b'], [0.6, '#6b7c36'], [0.85, '#879445'], [1, '#a2a95a']],
    grassBlade: ['#7f9140', '#93a34c', '#5d6e2a', '#a9b45e'],
    dirt: [[0, '#4a3a26'], [0.4, '#6e5638'], [0.75, '#8b7049'], [1, '#a68a5d']],
    road: [[0, '#4d4a42'], [0.5, '#67635a'], [1, '#858074']],
    bank: '#5a4a32', water: ['#1f4f5a', '#2f6f78', '#4f9a9c'], tile: 'rgba(255,255,230,0.035)',
    tree: ['#2c3a17', '#3d4f20', '#55692b'], accent: '#9aa65a', fog: 'rgba(40,52,24,0.0)',
  },
  desert: {
    grass: [[0, '#9c7f4a'], [0.35, '#b89a5f'], [0.6, '#cdb276'], [0.85, '#dcc48b'], [1, '#e8d6a2']],
    grassBlade: ['#a08a4c', '#8a7a3e', '#b8a463', '#76703a'],
    dirt: [[0, '#7a5a35'], [0.4, '#946f43'], [0.75, '#ad8853'], [1, '#c4a06a']],
    road: [[0, '#5a534a'], [0.5, '#736b5f'], [1, '#8e8678']],
    bank: '#8a6a40', water: ['#1d5a66', '#2f7c84', '#5aa8a6'], tile: 'rgba(255,240,200,0.04)',
    tree: ['#4a5a28', '#5d6e30', '#7a8a40'], accent: '#e2c98a', fog: 'rgba(80,60,30,0.0)',
  },
  winter: {
    grass: [[0, '#9aa6ad'], [0.35, '#b8c3c8'], [0.6, '#d3dbde'], [0.85, '#e6ecee'], [1, '#f6f9fa']],
    grassBlade: ['#8a9a8a', '#6f8070', '#a9b8ac', '#5d6e5e'],
    dirt: [[0, '#4e4a46'], [0.4, '#67615a'], [0.75, '#827a70'], [1, '#9c958a']],
    road: [[0, '#4a4d52'], [0.5, '#62666c'], [1, '#7e838a']],
    bank: '#5e5a56', water: ['#21485e', '#356d86', '#6aa2b8'], tile: 'rgba(255,255,255,0.05)',
    tree: ['#22382c', '#2f4a3a', '#46644f'], accent: '#ffffff', fog: 'rgba(200,220,235,0.0)',
  },
};

const cache = {};
export function texture(name, biome = 'woodland') {
  const key = name + ':' + biome;
  if (cache[key]) return cache[key];
  const B = BIOMES[biome];
  let tex;
  switch (name) {
    case 'grass': {
      const f = fbmField(256, 11, { baseFreq: 4, octaves: 6, gain: 0.55, warp: 0.25 });
      tex = rampTexture(256, f, B.grass, { contrast: 1.7, grain: 14, seed: 5 });
      // painterly blade strokes
      const g = tex.getContext('2d');
      const rnd = artRng(77);
      for (let i = 0; i < 1600; i++) {
        const x = rnd() * 256, y = rnd() * 256, l = 2 + rnd() * 5;
        g.strokeStyle = B.grassBlade[(rnd() * B.grassBlade.length) | 0];
        g.globalAlpha = 0.25 + rnd() * 0.35;
        g.lineWidth = 0.8 + rnd() * 0.8;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rnd() - 0.5) * 2.5, y - l);
        g.stroke();
        // wrap around edges to remain tileable
        if (y - l < 0) { g.beginPath(); g.moveTo(x, y + 256); g.lineTo(x, y + 256 - l); g.stroke(); }
      }
      g.globalAlpha = 1;
      break;
    }
    case 'dirt': {
      const f = fbmField(256, 21, { baseFreq: 5, octaves: 6, gain: 0.55, warp: 0.4 });
      tex = rampTexture(256, f, B.dirt, { contrast: 1.8, grain: 18, seed: 6 });
      const g = tex.getContext('2d');
      const rnd = artRng(19);
      for (let i = 0; i < 260; i++) {
        const x = rnd() * 256, y = rnd() * 256, r = 0.6 + rnd() * 2;
        g.fillStyle = rnd() < 0.5 ? 'rgba(30,20,10,0.35)' : 'rgba(255,240,200,0.18)';
        g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2); g.fill();
      }
      break;
    }
    case 'road': {
      const f = fbmField(256, 31, { baseFreq: 8, octaves: 5, gain: 0.5 });
      tex = rampTexture(256, f, B.road, { contrast: 1.3, grain: 26, seed: 7 });
      break;
    }
    case 'concrete': {
      const f = fbmField(128, 41, { baseFreq: 4, octaves: 5, gain: 0.6 });
      tex = rampTexture(128, f, [[0, '#6d6c66'], [0.5, '#8f8d85'], [1, '#b1aea4']], { contrast: 1.4, grain: 22, seed: 8 });
      const g = tex.getContext('2d');
      const rnd = artRng(5);
      g.strokeStyle = 'rgba(40,38,34,0.35)'; g.lineWidth = 0.7;
      for (let i = 0; i < 6; i++) { g.beginPath(); let x = rnd() * 128, y = rnd() * 128; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 18; y += (rnd() - 0.5) * 18; g.lineTo(x, y); } g.stroke(); }
      break;
    }
    case 'metal': {
      const f = fbmField(128, 51, { baseFreq: 4, octaves: 4, gain: 0.5 });
      tex = rampTexture(128, f, [[0, '#55595a'], [0.5, '#6f7476'], [1, '#8c9294']], { contrast: 1.2, grain: 12, seed: 9 });
      break;
    }
    case 'wood': {
      const { c, g } = makeCanvas(128, 128);
      const rnd = artRng(61);
      g.fillStyle = '#6b4a2b'; g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 1) {
        g.fillStyle = `rgba(${40 + rnd() * 50},${25 + rnd() * 30},${10 + rnd() * 15},${0.15 + rnd() * 0.2})`;
        g.fillRect(0, y, 128, 1);
      }
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(30,18,8,0.25)'; g.fillRect(rnd() * 128, rnd() * 128, 6 + rnd() * 20, 0.8); }
      tex = c;
      break;
    }
    case 'water': {
      const f = fbmField(256, 71, { baseFreq: 4, octaves: 5, gain: 0.55, warp: 0.6 });
      tex = rampTexture(256, f, [[0, B.water[0]], [0.55, B.water[1]], [1, B.water[2]]], { contrast: 1.5, grain: 6, seed: 10 });
      break;
    }
    case 'sand': {
      const f = fbmField(128, 81, { baseFreq: 6, octaves: 5, gain: 0.5 });
      tex = rampTexture(128, f, [[0, '#a8915a'], [0.5, '#c6ad74'], [1, '#e0cc96']], { contrast: 1.3, grain: 20, seed: 11 });
      break;
    }
    case 'cloth': {
      const f = fbmField(64, 91, { baseFreq: 8, octaves: 3, gain: 0.5 });
      tex = rampTexture(64, f, [[0, '#5a5a4a'], [1, '#8a8a74']], { contrast: 1.2, grain: 30, seed: 12 });
      break;
    }
    default: throw new Error('unknown texture ' + name);
  }
  cache[key] = tex;
  return tex;
}

export function pattern(g, name, biome, scale = 1) {
  const p = g.createPattern(texture(name, biome), 'repeat');
  if (scale !== 1 && p.setTransform) p.setTransform(new DOMMatrix().scale(scale));
  return p;
}
