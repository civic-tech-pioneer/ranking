/** S644: a successful pin notice expires after settling or a later figures change, except while hovered or focused (design/TECHNICAL.md section 6). */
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
    const page = await browser.newPage({ viewport: { width: 375, height: 900 } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      const ids = ['a', 'b', 'c']; let pinned = [], version = 1;
      window.watane = { on: () => {}, call: async (name, args) => {
        if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
        if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
        if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject.toUpperCase(), body: '', included: true })) };
        if (name === 'api.standings') return { ok: ids.map(subject => ({ subject, title: subject.toUpperCase(), 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] })) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.pin-as') { pinned = args.pinned ? [args.subject] : []; version++; return { ok: 'pin:1' }; }
        if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned.includes(entry) ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    const row = subject => page.locator(`[data-ladder-subject="${subject}"]`);
    const pin = async subject => { await row(subject).locator('.pin-action').click(); await row(subject).locator('.notice').waitFor(); };
    await pin('a');
    const figures = row('a').locator('.figures');
    const style = await figures.evaluate(node => ({ opacity: getComputedStyle(node).opacity, visibility: getComputedStyle(node).visibility, aria: node.getAttribute('aria-hidden') }));
    if (style.opacity !== '0' || style.visibility !== 'visible' || style.aria !== null) throw new Error(`Figures are missing from accessibility layout: ${JSON.stringify(style)}`);
    await page.waitForTimeout(4400);
    if (await row('a').locator('.notice').count()) throw new Error('Counted pin notice outlived four seconds after settling');
    if (await figures.evaluate(node => getComputedStyle(node).opacity) !== '1') throw new Error('Figures stayed hidden after Counted cleared');
    await pin('b'); await row('b').locator('.notice').hover(); await page.waitForTimeout(4400);
    if (!await row('b').locator('.notice').count()) throw new Error('Hovered pin notice expired');
    await page.mouse.move(0, 0); await row('b').locator('.notice').waitFor({ state: 'detached', timeout: 1000 });
    await pin('c'); await row('c').locator('.notice button').focus(); await page.waitForTimeout(4400);
    if (!await row('c').locator('.notice').count()) throw new Error('Focused pin notice expired');
    await page.evaluate(() => document.activeElement?.blur()); await row('c').locator('.notice').waitFor({ state: 'detached', timeout: 1000 });
    console.log('S644 pin notice expires after settling, pauses for hover or focus, and figures remain accessible');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
