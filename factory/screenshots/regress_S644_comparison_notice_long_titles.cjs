/** S644 red: at 375 px a comparison notice with two long titles shows its whole sentence and Retract (design/TECHNICAL.md section 6). */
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
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      const titles = ['Repave the cycle path between the station and the north school', 'Replace the broken street lights along the river walk and the bridge', 'Item 02'];
      const ids = ['a', 'b', 'c']; let answered = false;
      window.watane = { on: () => {}, call: async name => {
        if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 3 }] };
        if (name === 'api.entries') return { ok: ids.map((subject, i) => ({ subject, title: titles[i], body: '', included: true })) };
        if (name === 'api.standings') return { ok: ids.map((subject, i) => ({ subject, title: titles[i], 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 1, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] })) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.view-version') return { ok: { mark: '1', 'unreadable-kinds': [] } };
        if (name === 'api.next-pairs') return { ok: [answered ? { id: 'pair:2', a: 'b', b: 'c', need: 'cover', reason: '', priority: 1 } : { id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
        if (name === 'api.prefer-as') { answered = true; return { ok: 'att:1' }; }
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    const a = page.locator('.compare .pair button').first(); await a.waitFor(); await a.scrollIntoViewIfNeeded();
    await a.click();
    const notice = page.locator('.compare .notice').first(); await notice.waitFor();
    await page.waitForTimeout(1500);
    const m = await notice.evaluate(node => { const box = node.getBoundingClientRect(), retract = node.querySelector('button')?.getBoundingClientRect();
      return { scroll: node.scrollHeight, client: node.clientHeight, retractInside: !!retract && retract.top >= box.top - .5 && retract.bottom <= box.bottom + .5 && retract.bottom <= innerHeight }; });
    if (m.scroll > m.client + 1) throw new Error(`comparison notice clipped at 375px: ${m.scroll}px of text in ${m.client}px`);
    if (!m.retractInside) throw new Error('Retract hidden inside the comparison notice at 375px');
    console.log('S644 comparison notice whole at 375 px with long titles');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
