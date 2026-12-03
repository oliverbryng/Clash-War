// Screenshots of non-battle scenes.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '.';
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '8095' } });
await new Promise((r) => setTimeout(r, 400));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://localhost:8095/');
await page.waitForFunction(() => window.__CLASHWAR__?.game.scene?.constructor.name === 'MenuScene', null, { timeout: 60000 });
const go = async (mod, cls, arg) => {
  await page.evaluate(async ([mod, cls, arg]) => { const m = await import(mod); window.__CLASHWAR__.game.goto(() => new m[cls](arg)); }, [mod, cls, arg]);
  await page.waitForTimeout(1600);
};
await go('/src/ui/scenes/deck.js', 'DeckScene', 'deck');
await page.screenshot({ path: `${out}/s-deck.png` });
await page.mouse.click(34 * 0.75 + 50, (560 + 50 + 60) * 0.75); await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/s-detail.png` });
await go('/src/ui/scenes/shop.js', 'ShopScene');
await page.screenshot({ path: `${out}/s-shop.png` });
await page.evaluate(async () => { const m = await import('/src/ui/scenes/settings.js'); window.__CLASHWAR__.game.overlay = new m.SettingsOverlay(); });
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/s-settings.png` });
console.log('ERRORS:', errors.slice(0, 10).join('\n'));
await browser.close(); srv.kill();
