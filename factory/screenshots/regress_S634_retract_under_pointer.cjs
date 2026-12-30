/** S634 r2: after a comparison at 1280 px, the page must not move the "Counted." Retract under the pointer that just answered, design/TECHNICAL.md section 6. */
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
    const page = await browser.newPage({ viewport: { width: 1280, height: 740 } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Sim board', criterion: 'Most useful', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      const ids = Array.from({ length: 16 }, (_, i) => `e${i}`); const answered = [];
      const pairs = [['e0', 'e1'], ['e2', 'e3'], ['e4', 'e5'], ['e6', 'e7']];
      const row = s => ({ subject: s, title: `Item ${s}`, 'fused-milli': null, 'tier-label': '', 'strength-milli': null, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] });
      window.calls = [];
      window.watane = { on: () => {}, call: async (name, args) => {
        window.calls.push(name);
        if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 16 }] };
        if (name === 'api.entries') return { ok: ids.map(s => ({ subject: s, title: `Item ${s}`, body: '', included: true })) };
        if (name === 'api.next-pairs') return { ok: pairs.filter(([a]) => !answered.includes(a)).map(([a, b], i) => ({ id: `p${a}`, a, b, need: 'cover', reason: '', priority: i })) };
        if (name === 'api.standings') return { ok: ids.map(row) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.prefer-as') { answered.push(args.a); return { ok: `att:${answered.length}` }; }
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    const first = page.locator('.compare .pair button').first();
    await first.waitFor(); await page.waitForTimeout(300);
    const box = await first.boundingBox(); const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const beforeY = await page.evaluate(() => scrollY);
    await page.mouse.click(x, y);
    await page.locator('.compare .notice').waitFor(); await page.waitForTimeout(700);
    const afterY = await page.evaluate(() => scrollY);
    const under = await page.evaluate(([px, py]) => { const button = document.elementFromPoint(px, py)?.closest('button'); return button ? button.textContent.trim().replace(/\s+/g, ' ') : ''; }, [x, y]);
    await page.mouse.click(x, y); await page.waitForTimeout(500);
    const retracted = (await page.evaluate(() => window.calls)).includes('api.retract-as');
    if (/^Retract/.test(under) || retracted || afterY !== beforeY) { console.error(`FAIL a second click where A was pressed lands on [${under}]; retract-as called: ${retracted}; scrollY ${beforeY} -> ${afterY}`); process.exitCode = 1; }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
