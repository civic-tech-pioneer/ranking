/** S644 P3.1: a Pin whose own row moves while its reply is pending reveals its notice in view. */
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
    const page = await browser.newPage({ viewport: { width: 375, height: 740, hasTouch: true, isMobile: true } });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      let ids = Array.from({ length: 30 }, (_, i) => 'e' + i); let pinned = false; const listeners = []; window.__move = () => { ids = [ids[29], ...ids.slice(0, 29)]; listeners.forEach(cb => cb({ type: 'changed' })); };
      const standing = (subject, i) => ({ subject, title: 'Entry ' + subject.toUpperCase(), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
      window.watane = { on: cb => listeners.push(cb), call: async (name, args) => {
        if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
        if (name === 'api.view-version') return { ok: { mark: String(pinned), 'unreadable-kinds': [] } };
        if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: 'Entry ' + subject.toUpperCase(), body: '', included: true })) };
        if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.pin-as') { await new Promise(resolve => setTimeout(resolve, 800)); pinned = args.pinned; return { ok: 'pin:1' }; }
        if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned && entry === 'e29' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    const pin = page.locator('[data-ladder-subject="e29"] .pin-action'); await pin.waitFor();
    await pin.focus();
    await pin.evaluate(node => node.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await pin.press('Enter');
    await page.waitForTimeout(150);
    await page.evaluate(() => window.__move());
    const notice = page.locator('[data-ladder-subject="e29"] .notice'); await notice.waitFor();
    await page.waitForTimeout(700);
    const box = await notice.evaluate(node => { const r = node.getBoundingClientRect(); return { top:r.top, bottom:r.bottom, height:innerHeight }; });
    if (box.top < 0 || box.bottom > box.height) throw new Error(`moved Pin notice left viewport: ${JSON.stringify(box)}`);
    console.log(`S644 moved Pin reveal: notice at ${box.top.toFixed(1)}–${box.bottom.toFixed(1)} px`);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
