/** S635 outcome 4: at 1280 px the pin notice sits beside Pin's spot, not on it; a second press there hits Pin (design/TECHNICAL.md section 6). */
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
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Forty items', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      const ids = ['a', 'b', 'c']; let pinned = [];
      const row = (s, i) => ({ subject: s, title: `Item 0${i}`, 'fused-milli': 700 - i * 100, 'tier-label': '', 'strength-milli': 2130 - i * 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 9, split: false, certainty: 'likely', 'low-milli': 72, 'high-milli': 983, places: [] });
      window.watane = { on: () => {}, call: async (name, args) => {
        if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 3 }] };
        if (name === 'api.entries') return { ok: ids.map((s, i) => ({ subject: s, title: `Item 0${i}`, body: '', included: true })) };
        if (name === 'api.standings') return { ok: ids.map(row) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.pinned') return { ok: pinned };
        if (name === 'api.pin-as') { pinned = args.pinned ? [args.subject] : []; return { ok: 'att:1' }; }
        if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned.includes(entry) ? [{ id: 'att:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    const pin = page.locator('.ladder > li').nth(1).locator('.pin-action');
    await pin.waitFor(); await page.waitForTimeout(500); await pin.scrollIntoViewIfNeeded();
    const box = await pin.boundingBox(); const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.click(x, y);
    await page.locator('.ladder .notice').waitFor({ timeout: 5000 });
    await page.waitForTimeout(500);
    const hit = await page.evaluate(([x, y]) => { const n = document.elementFromPoint(x, y); return { pin: !!n?.closest('.pin-action'), notice: !!n?.closest('.notice'), label: n?.closest('button')?.getAttribute('aria-label') ?? n?.tagName }; }, [x, y]);
    if (!hit.pin || hit.notice) throw new Error(`regress_S635_pin_notice_beside_pin: a second press on Pin's spot at 1280 px hits ${JSON.stringify(hit)}; expected Pin/Unpin, not the notice`);
    console.log('S635 pin notice beside Pin at 1280 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
