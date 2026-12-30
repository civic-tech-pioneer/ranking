/** S644: ten Alpha then Bravo actions at 375 px while another caller's write does not move the pin under the person's thumb after they pressed one (design/TECHNICAL.md section 6, P3.1). */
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
    for (let run = 0; run < 10; run++) {
    const page = await browser.newPage({ viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true });
    await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await page.addInitScript(() => {
      const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
      let ids = 'abcdefghijkl'.split(''); const listeners = []; let version = 1, pinned = ['h']; window.__getPinned = () => pinned; window.__otherWrites = 0; window.__startOtherWrites = () => setInterval(() => { window.__otherWrite(); window.__otherWrites++; }, 1000);
      window.__otherWrite = () => { ids = [ids[1], ids[0], ...ids.slice(2)]; version++; listeners.forEach(cb => cb({ type: 'changed' })); };
      const standing = (subject, i) => ({ subject, title: subject === 'h' ? 'Alpha' : subject === 'i' ? 'Bravo' : 'Entry ' + subject.toUpperCase(), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
      window.watane = { on: cb => listeners.push(cb), call: async (name, args) => {
        if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
        if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
        if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject === 'h' ? 'Alpha' : subject === 'i' ? 'Bravo' : 'Entry ' + subject.toUpperCase(), body: '', included: true })) };
        if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
        if (name === 'api.chosen-prior') return { ok: 'none' };
        if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
        if (name === 'api.pin-as') { pinned = args.pinned ? [args.subject] : []; version++; return { ok: 'pin:1' }; }
        if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned.includes(entry) ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
        return { ok: [] };
      } };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.locator('.sidebar button').first().click();
    const row = s => page.locator(`[data-ladder-subject="${s}"]`);
    await row('h').locator('.pin-action').waitFor();
    await row('h').evaluate(node => node.scrollIntoView({ block: 'center' }));
    const bravoNode = await row('i').elementHandle();
    await page.evaluate(() => window.__startOtherWrites());
    await row('h').locator('.pin-action').click();
    await row('h').locator('.pin-action', { hasText: 'Pin' }).waitFor();
    await page.waitForTimeout(350);
    const bravo = await row('i').locator('.pin-action').boundingBox();
    await page.touchscreen.tap(bravo.x + bravo.width / 2, bravo.y + bravo.height / 2);
    await row('i').locator('.pin-action', { hasText: 'Unpin' }).waitFor();
    await page.waitForTimeout(1150);
    const result = await page.evaluate(() => ({ pinned: window.__getPinned(), writes: window.__otherWrites }));
    if (result.writes < 1 || result.pinned.join(',') !== 'i') throw new Error(`run ${run + 1}: another caller wrote ${result.writes} times; pin landed on ${result.pinned}`);
    if (!await bravoNode.evaluate(node => node.isConnected)) throw new Error(`run ${run + 1}: Bravo row was replaced during refresh`);
    await page.close();
    }
    console.log('S644 ten of ten Alpha unpin and Bravo pin actions landed on Bravo with another caller writing once a second at 375 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
