/** S644 red: another caller raises an entry from above Bravo to the top; Bravo keeps its place, so a tap aimed at Bravo's Pin pins Bravo (design/TECHNICAL.md section 6, P3.1). */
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
    for (const width of [375, 1280]) for (const pressedAlphaFirst of [false, true]) for (const raised of ['f', 'g']) {
      const page = await browser.newPage({ viewport: { width, height: 700 }, hasTouch: true, isMobile: width === 375 });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(() => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let ids = 'abcdefghijkl'.split(''); const listeners = []; let version = 1; window.__pinned = [];
        window.__raise = s => { ids = [s, ...ids.filter(id => id !== s)]; version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const title = s => s === 'h' ? 'Alpha' : s === 'i' ? 'Bravo' : 'Entry ' + s.toUpperCase();
        const standing = (subject, i) => ({ subject, title: title(subject), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: title(subject), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pin-as') { window.__pinned = args.pinned ? [args.subject] : []; version++; return { ok: 'pin:1' }; }
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: window.__pinned.includes(entry) ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
          return { ok: [] };
        } };
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = s => page.locator(`[data-ladder-subject="${s}"]`);
      await row('h').locator('.pin-action').waitFor();
      await row('h').evaluate(node => node.scrollIntoView({ block: 'center' })); await page.waitForTimeout(100);
      if (pressedAlphaFirst) {
        const a = await row('h').locator('.pin-action').boundingBox();
        await page.touchscreen.tap(a.x + a.width / 2, a.y + a.height / 2);
        await row('h').locator('.pin-action', { hasText: 'Unpin' }).waitFor(); await page.waitForTimeout(1500);
      }
      const aim = await row('i').locator('.pin-action').boundingBox();
      await page.evaluate(s => window.__raise(s), raised); // Bravo's place (9th) does not change
      await page.waitForTimeout(900);
      await page.touchscreen.tap(aim.x + aim.width / 2, aim.y + aim.height / 2);
      await page.waitForTimeout(700);
      const pinned = await page.evaluate(() => window.__pinned.join(','));
      if (pinned !== 'i') failures.push(`${width}px${pressedAlphaFirst ? ' after pinning Alpha' : ''}, ${raised} raised: tap aimed at Bravo pinned [${pinned}]`);
      await page.close();
    }
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('S644 a tap aimed at Bravo pins Bravo after another caller raises an entry above it, at 375 and 1280 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
