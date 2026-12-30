/** S644 red: at <=800 px a tap at the centre of a moved row's Pin hits that Pin and stores the entry, even with its movement label present (design/TECHNICAL.md section 6, P3.1). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
const LONG = { long5: 'Write the onboarding guide for new volunteers',
  long6: 'Rebuild the volunteer rota so weekend shifts are shared fairly across all the neighbourhood teams this spring' };
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  const failures = [];
  try {
    for (const [width, moved] of [[375, 'long5'], [430, 'long6'], [500, 'long6']]) {
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: true, isMobile: width < 500 });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(long => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const names = ['charlie', 'delta', 'long5', 'long6', 'echo', 'golf'];
        const title = s => long[s] || s[0].toUpperCase() + s.slice(1);
        window.__order = names.slice(); window.__pins = []; const listeners = []; let version = 1;
        window.__emit = () => { version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const standing = (subject, i) => ({ subject, title: title(subject), 'fused-milli': 900 - i * 100, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 100, 'high-milli': 900, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: names.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: names.map(subject => ({ subject, title: title(subject), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: window.__order.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pin-as') { window.__pins.push(args.subject); return { ok: 'pin:' + window.__pins.length }; }
          if (name === 'api.entry-inspections') return { ok: names.map(entry => ({ entry, rows: [] })) };
          return { ok: [] };
        } };
      }, LONG);
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = page.locator(`[data-ladder-subject="${moved}"]`);
      await row.locator('.pin-action').waitFor();
      await page.evaluate(moved => { window.__order = [moved, ...window.__order.filter(s => s !== moved)]; window.__emit(); }, moved);
      await row.locator('.movement').waitFor({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(500); // the order animation is over; the label shows for about 1.5 s
      await row.evaluate(node => window.scrollBy(0, node.getBoundingClientRect().top - 300));
      await page.waitForTimeout(50);
      const box = await row.locator('.pin-action').boundingBox();
      const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [box.x + box.width / 2, box.y + box.height / 2]);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(300);
      const pins = await page.evaluate(() => window.__pins);
      if (pins[0] !== moved) failures.push(`${width} px: a tap on the Pin of "${LONG[moved]}" just after it moved hit .${hit} and pinned ${pins[0] || 'nothing'}`);
      await page.close();
    }
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('S644 a moved row keeps its Pin tappable while its movement label shows');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
