/** S644: a row whose place changes after an addition or removal above moves no more than one row height (design/TECHNICAL.md section 6, P3.1). */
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
    for (const width of [375, 1280]) for (const change of ['remove', 'add']) {
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: width === 375, isMobile: width === 375 });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(() => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let ids = 'abcdefghijkl'.split(''); const listeners = []; let version = 1;
        window.__change = kind => { if (kind === 'remove') ids = ids.filter(id => id !== 'c'); else ids = [...ids.slice(0, 2), 'newbie', ...ids.slice(2)]; version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const title = subject => subject === 'i' ? 'Rebuild the volunteer rota so weekend shifts are shared fairly across all the neighbourhood teams this spring' : 'Entry ' + subject.toUpperCase();
        const standing = (subject, i) => ({ subject, title: title(subject), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async name => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: title(subject), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: [] })) };
          return { ok: [] };
        } };
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = page.locator('[data-ladder-subject="i"]'); await row.waitFor();
      await page.evaluate(() => { const node = document.querySelector('[data-ladder-subject="i"]'); window.scrollBy(0, node.getBoundingClientRect().top - 300); });
      await page.waitForTimeout(300);
      const before = await row.evaluate(node => ({ y: node.getBoundingClientRect().top, height: node.getBoundingClientRect().height, scroll: scrollY }));
      const removedHeight = change === 'remove' ? await page.locator('[data-ladder-subject="c"]').evaluate(node => node.getBoundingClientRect().height) : null;
      await page.evaluate(kind => window.__change(kind), change);
      await page.waitForTimeout(1200);
      const after = await row.evaluate(node => ({ y: node.getBoundingClientRect().top, height: node.getBoundingClientRect().height, scroll: scrollY }));
      const label = await row.locator('.movement').evaluate(node => {
        const box = node.getBoundingClientRect();
        const title = node.closest('li').querySelector('.ladder-toggle').getBoundingClientRect();
        const pin = node.closest('li').querySelector('.pin-action').getBoundingClientRect();
        const mark = node.closest('li').querySelector('.pin-mark').getBoundingClientRect();
        const overlaps = other => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top;
        return { text: node.textContent, visible: box.width > 0 && box.height > 0, coversTitle: overlaps(title), coversPin: overlaps(pin), coversMark: overlaps(mark) };
      });
      if (!label.visible || label.coversTitle || label.coversPin || label.coversMark) throw new Error(`${width}px ${change}: movement label obscured: ${JSON.stringify(label)}`);
      if (width <= 800 && Math.abs(after.height - before.height) > .1) throw new Error(`${width}px ${change}: movement label changed row height ${before.height} -> ${after.height}`);
      if (process.env.S644_CAPTURE && change === 'add') await page.screenshot({ path: path.join(__dirname, `S644-movement-${width}.png`) });
      const entryHeight = removedHeight ?? await page.locator('[data-ladder-subject="newbie"]').evaluate(node => node.getBoundingClientRect().height);
      const move = after.y - before.y;
      console.log(`${width}px ${change}: row moved ${move.toFixed(2)} px; entry height ${entryHeight.toFixed(2)} px; scroll ${before.scroll.toFixed(2)} -> ${after.scroll.toFixed(2)}`);
      if (Math.abs(move) > entryHeight + 1) throw new Error(`${width}px ${change}: moved more than one row height`);
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
