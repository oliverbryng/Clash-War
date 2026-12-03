// AI vs AI full match in the real renderer at high speed; screenshots + error capture + fps.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '.';
const speed = Number(process.argv[3] || 4);
const shotEvery = Number(process.argv[4] || 30);
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '8096' } });
await new Promise((r) => setTimeout(r, 400));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:8096/');
await page.waitForFunction(() => window.__CLASHWAR__?.game.scene?.constructor.name === 'MenuScene', null, { timeout: 60000 });
await page.evaluate(async (speed) => {
  const { BattleScene } = await import('/src/ui/scenes/battle.js');
  window.__CLASHWAR__.game.goto(() => new BattleScene({ autoplay: true, speed }));
}, speed);
let next = 5, i = 0, fpsMin = 999;
for (let k = 0; k < 2000; k++) {
  await page.waitForTimeout(250);
  const st = await page.evaluate(() => { const G = window.__CLASHWAR__.game; const s = G.scene; return { name: s.constructor.name, t: s.battle ? s.battle.time : 0, phase: s.battle?.phase, fps: G.fps, units: s.battle?.units.length, crowns: s.battle?.crowns }; });
  if (st.name === 'BattleScene' && st.t > 3) fpsMin = Math.min(fpsMin, st.fps);
  if (st.name === 'BattleScene' && st.t >= next) { await page.screenshot({ path: `${out}/auto${i++}.png` }); console.log('shot', i - 1, JSON.stringify(st)); next += shotEvery; }
  if (st.name === 'ResultsScene') { await page.waitForTimeout(3500); await page.screenshot({ path: `${out}/auto-results.png` }); console.log('results', JSON.stringify(st)); break; }
}
console.log('min fps', fpsMin.toFixed(1));
console.log('ERRORS:', errors.slice(0, 10).join('\n'));
await browser.close(); srv.kill();
