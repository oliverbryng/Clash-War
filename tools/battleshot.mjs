// Starts a battle, issues scripted deployments for the player, and grabs hi-res screenshots.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '.';
const plan = JSON.parse(process.argv[3] || '[]'); // [[atSecond, cardId, x, y]]
const shots = JSON.parse(process.argv[4] || '[10]');
const dsf = Number(process.argv[5] || 1);
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '8097' } });
await new Promise((r) => setTimeout(r, 400));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: dsf });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:8097/');
await page.waitForFunction(() => window.__CLASHWAR__?.game.scene?.constructor.name === 'MenuScene', null, { timeout: 60000 });
await page.evaluate(async () => {
  const { BattleScene } = await import('/src/ui/scenes/battle.js');
  const G = window.__CLASHWAR__.game; G.goto(() => new BattleScene());
});
await page.waitForFunction(() => window.__CLASHWAR__.game.scene.constructor.name === 'BattleScene' && window.__CLASHWAR__.game.transDir === 0, null, { timeout: 20000 });
const t0 = Date.now();
let pi = 0, si = 0;
const maxT = Math.max(...shots, ...plan.map(p => p[0])) + 0.5;
while ((Date.now() - t0) / 1000 < maxT + 3) {
  const bt = await page.evaluate(() => window.__CLASHWAR__.game.scene.battle?.time ?? -1);
  while (pi < plan.length && bt >= plan[pi][0]) {
    const [, card, x, y] = plan[pi++];
    const r = await page.evaluate(([card, x, y]) => {
      const s = window.__CLASHWAR__.game.scene; const b = s.battle; const p = b.players[0];
      if (!p.hand.includes(card)) { p.hand[0] = card; }
      p.elixir = 10;
      return b.issue({ team: 0, cardId: card, x, y });
    }, [card, x, y]);
    if (!r.ok) console.log('deploy failed', card, r.reason);
  }
  if (si < shots.length && bt >= shots[si]) { await page.screenshot({ path: `${out}/b${si}.png` }); si++; }
  if (si >= shots.length && pi >= plan.length) break;
  await page.waitForTimeout(100);
}
const info = await page.evaluate(() => { const s = window.__CLASHWAR__.game.scene; const b = s.battle; return b ? { units: b.units.map(u => u.def.id + ':' + u.team), time: b.time.toFixed(1), crowns: b.crowns, hp: b.towers.map(t => Math.round(t.hp)) } : s.constructor.name; });
console.log(JSON.stringify(info));
console.log('ERRORS:', errors.slice(0, 10).join('\n'));
await browser.close(); srv.kill();
