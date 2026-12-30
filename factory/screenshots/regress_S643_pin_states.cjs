/** S643 r1: Pin and title stay within 1 px in every action state at 375 and 1280 px, TECHNICAL 6. */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file));
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()) });
  try {
    for (const width of [375, 1280]) for (const long of [false, true]) for (const mode of ['set', 'unpin', 'saving', 'refused', 'saved-failed']) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(({ long, mode }) => {
        const title = long ? 'A very long civic project title that fills the standing row and keeps going for another sentence' : 'Item A';
        const frame = { title: 'Board', criterion: 'Priority', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let pinned = mode === 'unpin';
        const standing = subject => ({ subject, title: subject === 'a' ? title : 'Item B', 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] });
        window.watane = { on: () => {}, call: async name => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
          if (name === 'api.view-version') return { ok: { mark: pinned ? 'pinned' : 'clear', 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'a' ? title : 'Item B', body: '', included: true })) };
          if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.entry-inspections') return mode === 'saved-failed' && pinned ? { err: 'storage_failed' } : { ok: ['a', 'b'].map(entry => ({ entry, rows: entry === 'a' && pinned ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] : [] })) };
          if (name === 'api.pin-as') {
            if (mode === 'saving') await new Promise(resolve => setTimeout(resolve, 2000));
            else await new Promise(resolve => setTimeout(resolve, 180));
            if (mode === 'refused') return { err: 'not_granted' };
            pinned = !pinned; return { ok: 'pin:1' };
          }
          return { ok: [] };
        } };
      }, { long, mode });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = page.locator('[data-ladder-subject="a"]');
      const pin = row.locator('.pin-action'), title = row.locator('.ladder-toggle');
      await pin.waitFor(); await pin.scrollIntoViewIfNeeded();
      const beforePin = await pin.boundingBox(), beforeTitle = await title.boundingBox();
      await pin.focus(); await page.keyboard.press('Enter');
      if (mode === 'saving') await pin.getByText('Saving…').waitFor();
      else if (mode === 'refused') await row.locator('[role="alert"]').waitFor();
      else await row.locator('[role="status"]').waitFor();
      const afterPin = await pin.boundingBox(), afterTitle = await title.boundingBox();
      for (const [label, before, after] of [['Pin', beforePin, afterPin], ['title', beforeTitle, afterTitle]]) {
        if (['x', 'y', 'width', 'height'].some(key => Math.abs(before[key] - after[key]) > 1))
          throw new Error(`${mode} ${label} moved at ${width}px long=${long}: ${JSON.stringify({ before, after })}`);
      }
      if (await pin.getAttribute('disabled') !== null) throw new Error(`${mode} disabled Pin`);
      if (!await pin.evaluate(node => document.activeElement === node)) throw new Error(`${mode} lost focus at ${width}px long=${long}`);
      await page.close();
    }
    console.log('S643 Pin and title stable in all states at 375 and 1280 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
