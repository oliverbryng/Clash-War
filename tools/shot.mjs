// usage: node tools/shot.mjs <previewModule> <out.png> [w] [h]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
const [mod, out, w = 1200, h = 900] = process.argv.slice(2);
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '8099' } });
await new Promise((r) => setTimeout(r, 400));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on('console', (m) => console.log('console:', m.text()));
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://localhost:8099/tools/preview.html?m=${encodeURIComponent(mod)}`);
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 }).catch(e => console.log('timeout'));
await page.screenshot({ path: out });
await browser.close(); srv.kill();
