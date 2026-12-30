/** S643 outcome 1, 3: a refused pin or comparison says so beside the control, in view, without moving Pin or the title, focus kept (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
const failures = [];
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    for (const width of [375, 1280]) for (const scenario of ['pin', 'compare', 'compare-saved-view-fails']) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(({ savedViewFails }) => {
        const frame = { title: 'Board', criterion: 'Do first', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let saved = false;
        const ids = ['a', 'b', 'c', 'd'];
        const row = s => ({ subject: s, title: `Item ${s}`, 'fused-milli': null, 'tier-label': '', 'strength-milli': null, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] });
        window.watane = { on: () => {}, call: async name => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 4 }] };
          if (name === 'api.entries') return { ok: ids.map(s => ({ subject: s, title: `Item ${s}`, body: '', included: true })) };
          if (name === 'api.standings') return { ok: ids.map(row) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.order-version') return { ok: 1 };
          if (name === 'api.view-version') return { ok: { mark: saved ? '2' : '1', 'unreadable-kinds': [] } };
          if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
          if (name === 'api.entry-inspections') return saved && savedViewFails ? { err: 'storage_failed' } : { ok: ids.map(entry => ({ entry, rows: [] })) };
          if (name === 'api.pin-as' || name === 'api.prefer-as') { await new Promise(r => setTimeout(r, 200)); if (savedViewFails) { saved = true; return { ok: 'statement:1' }; } return { err: 'not_granted' }; }
          return { ok: [] };
        } };
      }, { savedViewFails: scenario === 'compare-saved-view-fails' });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      await page.locator('.standings .pin-action').first().waitFor(); await page.waitForTimeout(400);
      const label = `${scenario} at ${width}px`;
      if (scenario === 'pin') {
        const li = page.locator('.standings > li').nth(2), pin = li.locator('.pin-action'), title = li.locator('.ladder-toggle');
        await pin.scrollIntoViewIfNeeded();
        const p0 = await pin.boundingBox(), t0 = await title.boundingBox();
        await pin.focus(); await page.keyboard.press('Enter');
        await li.locator('[role=alert]').waitFor({ timeout: 3000 }); await page.waitForTimeout(300);
        const p1 = await pin.boundingBox(), t1 = await title.boundingBox();
        for (const [what, a, b] of [['Pin', p0, p1], ['title', t0, t1]])
          if (['x', 'y', 'width', 'height'].some(k => Math.abs(a[k] - b[k]) > 1)) failures.push(`${label}: ${what} moved ${JSON.stringify({ before: a, after: b })}`);
        const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.pin-action'), [p0.x + p0.width / 2, p0.y + p0.height / 2]);
        if (!hit) failures.push(`${label}: the refusal covers the spot where Pin was`);
        const focus = await page.evaluate(() => document.activeElement?.className ?? '');
        if (!focus.includes('pin-action')) failures.push(`${label}: focus left Pin for <${focus || 'body'}>`);
      } else {
        await page.locator('.compare .pair button').first().click();
        const alert = page.locator(scenario === 'compare-saved-view-fails' ? '.compare .comparison-feedback > .notice[role=status]' : '.compare [role=alert]');
        await alert.waitFor({ timeout: 3000 }); await page.waitForTimeout(500);
        const box = await alert.evaluate(n => { const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight }; });
        if (box.top < 0 || box.bottom > box.h) failures.push(`${label}: the comparison line is out of view ${JSON.stringify(box)}`);
      }
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
  if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; } else console.log('S643 comparison lines in view; Pin and title still');
})().catch(error => { console.error(error); process.exitCode = 1; });
