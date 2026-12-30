/** S634 r1: the tier notice stays in view at 375 px when the chip moves far, design/TECHNICAL.md section 6. */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 740 } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      const titles = { a: 'Alpha', b: 'Beta', c: 'Gamma', d: 'Delta', e: 'Epsilon', f: 'Zeta', g: 'Eta', h: 'Theta' };
      const tiers = { a: '', b: 'S', c: 'A', d: 'B', e: 'C', f: 'D', g: 'E', h: '' };
      const row = subject => ({ subject, title: titles[subject], 'fused-milli': null, 'tier-label': tiers[subject], 'strength-milli': null, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: tiers[subject] ? [{ voice: 'self', place: 0, tier: tiers[subject] }] : [] });
      window.watane = { on: () => {}, call: async (name, args) => {
        if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 4 }] };
        if (name === 'api.entries') return { ok: Object.keys(titles).map(subject => ({ subject, title: titles[subject], body: '', included: true })) };
        if (name === 'api.chosen-prior') return { ok: 'tiers' };
        if (name === 'api.standings') return { ok: Object.keys(titles).map(row) };
        if (name === 'api.tier-as') { tiers[args.subject] = args.tier; return { ok: 'att:' + Math.random() }; }
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().focus(); await page.keyboard.press('Enter');
    await page.locator('.tier-board').waitFor();
    for (const tier of ['S', 'F']) {
      await page.locator(`button[aria-label="Place Alpha in tier ${tier}"]`).focus(); await page.keyboard.press('Enter');
      await page.locator('.tier-board .notice').waitFor(); await page.waitForTimeout(500);
    }
    const box = await page.locator('.tier-board .notice').evaluate(n => { const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: innerHeight }; });
    if (box.top < 0 || box.bottom > box.height) { console.error('FAIL tier notice out of view', JSON.stringify(box)); process.exitCode = 1; }
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    if (focused !== 'Place Alpha in tier F') { console.error('FAIL tier focus moved to', focused); process.exitCode = 1; }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
