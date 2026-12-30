/** S644 P3.1: a Pin whose own top stays put does not scroll to reveal its notice at the viewport edge. */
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
    const page = await browser.newPage({ viewport: { width: 1280, height: 700 } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      const ids = 'abcdefghijkl'.split(''); let pinned = false;
      const standing = (subject, i) => ({ subject, title: 'Entry ' + subject.toUpperCase(), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
      window.watane = { on: () => {}, call: async (name, args) => {
        if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
        if (name === 'api.view-version') return { ok: { mark: String(pinned), 'unreadable-kinds': [] } };
        if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: 'Entry ' + subject.toUpperCase(), body: '', included: true })) };
        if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.pin-as') { pinned = args.pinned; return { ok: 'pin:1' }; }
        if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned && entry === 'h' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    const pin = page.locator('[data-ladder-subject="h"] .pin-action'); await pin.waitFor();
    await pin.focus();
    await page.evaluate(() => { const box = document.querySelector('[data-ladder-subject="h"] .pin-action').getBoundingClientRect(); window.scrollBy(0, box.bottom - innerHeight); });
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => scrollY);
    await pin.press('Enter');
    await page.locator('[data-ladder-subject="h"] .notice').waitFor();
    await page.waitForTimeout(650);
    const after = await page.evaluate(() => scrollY);
    if (Math.abs(after - before) > 1) throw new Error(`stationary Pin at 1280×700 scrolled ${after - before}px`);
    console.log(`S644 stationary Pin reveal: ${after - before}px scroll at 1280×700`);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
