/** S644 red: a Prior choice refused for a missing tier read clears by itself once the read is back (design/TECHNICAL.md section 6, P3.7). */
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
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      const ids = ['a', 'b']; let listeners = []; window.__tierReadable = false; let version = 1;
      window.__emit = () => { version++; listeners.forEach(cb => cb({ type: 'changed' })); };
      window.watane = { on: cb => listeners.push(cb), call: async (name) => {
        if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 }] };
        if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': window.__tierReadable ? [] : ['local/ranking#ranking.tier'] } };
        if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject.toUpperCase(), body: '', included: true })) };
        if (name === 'api.standings') return { ok: ids.map(subject => ({ subject, title: subject.toUpperCase(), 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] })) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.choose-prior') return window.__tierReadable ? { ok: null } : { err: 'not_granted' };
        if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: [] })) };
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    await page.locator('.standings .pin-action').first().waitFor();
    await page.locator('select[aria-label="Prior"]').selectOption('tiers');
    const refusal = page.locator('[role="alert"]', { hasText: 'Approve ranking access' });
    await refusal.waitFor();
    await page.evaluate(() => { window.__tierReadable = true; window.__emit(); });
    await page.waitForTimeout(1500);
    if (await refusal.count()) throw new Error('Prior choice refusal for a missing tier read stayed after the read came back');
    console.log('S644 Prior choice refusal clears once the tier read is back');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
