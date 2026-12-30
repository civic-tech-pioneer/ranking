/** S635 outcome 4: at desktop and mobile widths, the pin notice leaves the title and Pin in place (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    for (const width of [375, 1280]) for (const longTitle of [false, true]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(longTitle => {
        const frame = { title: 'Forty items', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const ids = ['a', 'b', 'c']; let pinned = [];
        const title = i => longTitle && i === 1 ? 'A very long civic project title that fills the standing row and keeps going for another sentence' : `Item 0${i}`;
        const row = (s, i) => ({ subject: s, title: title(i), 'fused-milli': 700 - i * 100, 'tier-label': '', 'strength-milli': 2130 - i * 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 9, split: false, certainty: 'likely', 'low-milli': 72, 'high-milli': 983, places: [] });
        window.watane = { on: () => {}, call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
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
      const standing = page.locator('.ladder > li').nth(1);
      const pin = standing.locator('.pin-action');
      const title = standing.locator('.ladder-toggle');
      await pin.waitFor(); await page.waitForTimeout(500); await pin.scrollIntoViewIfNeeded();
      const beforePin = await pin.boundingBox(), beforeTitle = await title.boundingBox();
      const x = beforePin.x + beforePin.width / 2, y = beforePin.y + beforePin.height / 2;
      await page.mouse.click(x, y);
      await standing.locator('.notice').waitFor({ timeout: 5000 });
      await page.waitForTimeout(500);
      const afterPin = await pin.boundingBox(), afterTitle = await title.boundingBox();
      for (const [label, before, after] of [['Pin', beforePin, afterPin], ['title', beforeTitle, afterTitle]]) {
        if (Math.abs(before.x - after.x) > 1 || Math.abs(before.y - after.y) > 1 || Math.abs(before.width - after.width) > 1)
          throw new Error(`${label} moved at ${width}px long=${longTitle}: ${JSON.stringify({before,after})}`);
      }
      const hit = await page.evaluate(([x, y]) => { const n = document.elementFromPoint(x, y); return { pin: !!n?.closest('.pin-action'), notice: !!n?.closest('.notice') }; }, [x, y]);
      if (!hit.pin || hit.notice) throw new Error(`Pin spot blocked at ${width}px long=${longTitle}: ${JSON.stringify(hit)}`);
      if (longTitle) await standing.screenshot({ path: path.join(__dirname, `S635-pin-long-${width}.png`) });
      await page.close();
    }
    console.log('S635 pin/title stable at 375 and 1280 px with short and long titles');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
