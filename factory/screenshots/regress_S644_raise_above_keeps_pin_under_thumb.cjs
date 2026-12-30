/** S644 red: another caller raising an entry from above Bravo to the top, Bravo's place unchanged, must not scroll Bravo's Pin from under the finger (design/TECHNICAL.md section 6, P3.1). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  const failures = [];
  try {
    for (const [width, at] of [[375, 400], [1280, 250]]) {
      const touch = width < 400;
      const page = await browser.newPage({ viewport: { width, height: touch ? 740 : 800 }, hasTouch: touch, isMobile: touch });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(() => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const names = ['charlie', 'delta', 'echo', 'alpha', 'bravo', 'foxtrot', 'golf', 'hotel'];
        window.__order = names.slice(); window.__pins = []; let listeners = []; let version = 1;
        window.__emit = () => { version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const standing = (subject, i) => ({ subject, title: subject[0].toUpperCase() + subject.slice(1), 'fused-milli': 900 - i * 100, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 100, 'high-milli': 900, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: names.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: names.map(subject => ({ subject, title: subject[0].toUpperCase() + subject.slice(1), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: window.__order.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pin-as') { window.__pins.push(args.subject); return { ok: 'pin:' + window.__pins.length }; }
          if (name === 'api.entry-inspections') return { ok: names.map(entry => ({ entry, rows: [] })) };
          return { ok: [] };
        } };
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const bravo = page.locator('[data-ladder-subject="bravo"] .pin-action');
      await bravo.waitFor();
      await page.evaluate(at => { const r = document.querySelector('[data-ladder-subject="bravo"]'); window.scrollBy(0, r.getBoundingClientRect().top - at); }, at);
      await page.waitForTimeout(300);
      const before = await bravo.boundingBox();
      await page.evaluate(() => { window.__order = ['echo', 'charlie', 'delta', 'alpha', 'bravo', 'foxtrot', 'golf', 'hotel']; window.__emit(); });
      await page.waitForTimeout(1500);
      const after = await bravo.boundingBox();
      const x = before.x + before.width / 2, y = before.y + before.height / 2;
      if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
      await page.waitForTimeout(300);
      const pins = await page.evaluate(() => window.__pins);
      if (Math.abs(after.y - before.y) > 1 || pins[0] !== 'bravo')
        failures.push(`${width} px: Bravo's Pin moved ${(after.y - before.y).toFixed(1)} px with its place unchanged; the tap pinned ${pins[0] || 'nothing'}`);
      await page.close();
    }
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('S644 Bravo stays under the finger when an entry above it rises');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
