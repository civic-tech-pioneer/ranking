/** S644 outcome 1: at desktop and mobile widths, the pin notice leaves the title and Pin in place (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()) });
  try {
    for (const width of [375, 1280]) for (const longTitle of [false, true]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(longTitle => {
        const frame = { title: 'Forty items', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const ids = ['a', 'b', 'c']; let pinned = ['a'];
        const title = i => longTitle && i === 1 ? 'A very long civic project title that fills the standing row and keeps going for another sentence' : `Item 0${i}`;
        const row = (s, i) => ({ subject: s, title: title(i), 'fused-milli': 700 - i * 100, 'tier-label': '', 'strength-milli': 2130 - i * 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 9, split: false, certainty: 'likely', 'low-milli': 72, 'high-milli': 983, places: [] });
        window.watane = { on: () => {}, call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 3 }] };
          if (name === 'api.entries') return { ok: ids.map((s, i) => ({ subject: s, title: title(i), body: '', included: true })) };
          if (name === 'api.standings') return { ok: ids.map(row) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pinned') return { ok: pinned };
          if (name === 'api.pin-as') { pinned = args.pinned ? [args.subject] : []; return { ok: 'att:1' }; }
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned.includes(entry) ? [{ id: 'att:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
          return { ok: [] };
        } };
      }, longTitle);
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const alpha = page.locator('.ladder > li').nth(0).locator('.pin-action');
      const bravo = page.locator('.ladder > li').nth(1).locator('.pin-action');
      const below = page.locator('.ladder > li').nth(2).locator('.pin-action');
      await bravo.waitFor(); await page.waitForTimeout(500); await alpha.scrollIntoViewIfNeeded();
      await bravo.evaluate(node => { const r = node.getBoundingClientRect(); window.scrollBy(0, r.bottom - innerHeight + 20); });
      const rects = async () => Promise.all([alpha.boundingBox(), bravo.boundingBox(), below.boundingBox()]);
      const before = await rects();
      await alpha.click();
      await page.locator('.ladder > li').nth(0).locator('.notice').waitFor({ timeout: 5000 });
      const afterUnpin = await rects();
      const bravoHit = await bravo.evaluate(node => { const r = node.getBoundingClientRect(); return document.elementFromPoint(r.left+r.width/2, r.top+r.height/2)?.closest('.pin-action') === node; });
      if (!bravoHit) throw new Error(`Bravo covered after Alpha unpin at ${width}px`);
      if (process.env.S644_CAPTURE) await page.screenshot({ path: path.join(__dirname, `S644-bottom-${width}.png`) });
      await bravo.click();
      await page.locator('.ladder > li').nth(1).locator('.notice').waitFor({ timeout: 5000 });
      const afterPin = await rects();
      await page.waitForTimeout(2000);
      const afterTwoSeconds = await rects();
      for (const [phase, boxes] of [['unpin', afterUnpin], ['pin', afterPin], ['two seconds', afterTwoSeconds]]) {
        for (let i = 0; i < 3; i++) for (const key of ['x', 'y', 'width', 'height'])
          if (Math.abs(before[i][key] - boxes[i][key]) > 0.01)
            throw new Error(`${phase} moved control ${i} ${key} at ${width}: ${before[i][key]} -> ${boxes[i][key]}`);
      }
      await page.close();
    }
    console.log('S644 Alpha unpin and Bravo pin: 0 px movement through two seconds at 375 and 1280 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
