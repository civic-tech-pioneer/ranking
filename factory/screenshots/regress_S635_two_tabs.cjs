/** S635 two active 40-entry tabs keep page calls bounded (TECHNICAL 6). */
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
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    let calls = 0;
    const pages = await Promise.all([0, 1].map(async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.exposeFunction('countPageCall', () => ++calls);
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(() => {
        const ids = Array.from({ length: 40 }, (_, i) => `entry:${i}`);
        const frame = { title: 'Forty items', criterion: 'Priority', open: true, 'top-k': 5,
          'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const rows = ids.map(subject => ({ subject, title: subject, 'fused-milli': null,
          'tier-label': '', 'strength-milli': null, 'prior-milli': null, 'prior-label': '',
          'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0,
          'high-milli': 0, places: [] }));
        window.watane = { on: () => {}, call: async name => {
          if (await window.countPageCall() > 60) return { err: 'too_many_page_calls' };
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 40 }] };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject, body: '', included: true })) };
          if (name === 'api.standings') return { ok: rows };
          if (name === 'api.chosen-prior') return { ok: 'tiers' };
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: [] })) };
          if (name === 'api.tier-as') return { ok: 'tier:1' };
          return { ok: [] };
        } };
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      await page.locator('.tier-board button').first().waitFor();
      return page;
    }));
    const before = calls;
    const start = Date.now();
    await Promise.all(pages.map(async page => {
      await page.locator('.tier-board button').first().click();
      await page.getByText('Counted.').first().waitFor();
      if (await page.getByText('Too many page calls.').count()) throw new Error('page call limit reached');
    }));
    const elapsed = Date.now() - start;
    if (calls - before > 30 || calls > 60 || elapsed > 1200) throw new Error(`two tabs: ${calls - before} action calls, ${calls} total, ${elapsed} ms`);
    console.log(`S635 two 40-entry tabs: ${calls - before} action calls, ${calls} total, ${elapsed} ms`);
    await Promise.all(pages.map(page => page.close()));
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
