/**
 * Take screenshots of the running app.
 *   node scripts/shot.mjs <baseUrl> <scenes.json> <outDir>
 * scenes.json: [{ "name": "x", "state": { ...Partial<SimState> }, "ui": false, "width": 1280, "height": 720,
 *                 "eval": "optional JS run in the page", "waitMs": 300 }]
 * State is merged over the defaults (layers too) and playing defaults to false.
 * Scenes run in one browser, a few pages at a time. Page errors are printed and set exit code 1.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [url, scenesFile, outDir] = process.argv.slice(2);
if (!outDir) { console.error('usage: node scripts/shot.mjs <baseUrl> <scenes.json> <outDir>'); process.exit(2); }
const scenes = JSON.parse(readFileSync(scenesFile, 'utf8'));
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = false;
const queue = [...scenes];
async function worker() {
  for (let scene; (scene = queue.shift());) {
    const page = await browser.newPage({ viewport: { width: scene.width ?? 1280, height: scene.height ?? 720 } });
    const complain = (kind, text) => { failed = true; console.error(`[${scene.name}] ${kind}: ${text}`); };
    page.on('pageerror', (e) => complain('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error') complain('console', m.text()); });
    try {
      await page.goto(url, { waitUntil: 'load' });
      await page.evaluate(() => window.app.view.ready);
      if (scene.ui === false) await page.addStyleTag({ content: '#ui{display:none}' });
      await page.evaluate((state) => {
        const { store } = window.app;
        store.set({ playing: false, ...state, layers: { ...store.get().layers, ...state?.layers } });
      }, scene.state ?? {});
      if (scene.eval) console.log(`[${scene.name}]`, JSON.stringify(await page.evaluate(scene.eval)));
      await page.waitForTimeout(scene.waitMs ?? 300);
      await page.screenshot({ path: `${outDir}/${scene.name}.png` });
      console.log(`[${scene.name}] ok`);
    } catch (e) { complain('failed', e.message); }
    void page.close().catch(() => {});
  }
}
await Promise.all(Array.from({ length: Math.min(3, scenes.length) }, worker));
// Chrome occasionally never answers the request to close; exiting ends it anyway.
await Promise.race([browser.close(), new Promise((done) => setTimeout(done, 3000))]);
process.exit(failed ? 1 : 0);
