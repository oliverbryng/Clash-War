// Drives the real game in headless Chromium and saves screenshots: node tools/play.mjs <outdir> [battleSeconds]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '.';
const secs = Number(process.argv[3] || 20);
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '8098' } });
await new Promise((r) => setTimeout(r, 400));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
await page.goto('http://localhost:8098/');
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/0-loading.png` });
await page.waitForFunction(() => window.__CLASHWAR__ && window.__CLASHWAR__.game.scene && window.__CLASHWAR__.game.scene.constructor.name === 'MenuScene', null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/1-menu.png` });
// start battle
const sc = 540 / 720;
await page.mouse.click(360 * sc, 868 * sc);
await page.waitForTimeout(4500);
await page.screenshot({ path: `${out}/2-battle-start.png` });
// deploy some cards by dragging
const drag = async (slot, x, y) => {
  const cx = (100 + slot * (128 + (720 - 100 - 8 - 512) / 3) + 64) * sc, cy = (1074 + 80) * sc;
  await page.mouse.move(cx, cy); await page.mouse.down();
  await page.mouse.move(x * sc, y * sc, { steps: 6 }); await page.mouse.up();
};
for (let i = 0; i < secs; i++) {
  if (i % 3 === 0) await drag(i % 4, i % 2 ? 160 : 560, 700 + (i % 5) * 40);
  await page.waitForTimeout(1000);
  if (i === 8) await page.screenshot({ path: `${out}/3-battle-mid.png` });
}
await page.screenshot({ path: `${out}/4-battle-late.png` });
const info = await page.evaluate(() => { const s = window.__CLASHWAR__.game.scene; const b = s.battle; return b ? { units: b.units.length, time: b.time, crowns: b.crowns, phase: b.phase, hp: b.towers.map(t => Math.round(t.hp)) } : s.constructor.name; });
console.log(JSON.stringify(info));
console.log('ERRORS:', errors.slice(0, 10).join('\n'));
await browser.close(); srv.kill();
