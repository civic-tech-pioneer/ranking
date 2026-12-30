/** S644 red: at <=800 px the movement label of a moved row covers neither its title nor its Pin, and a tap at the Pin's centre still pins it, for wrapped titles (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
const titles = ['Bravo', 'Bravo with a title that wraps to two lines here', 'Bravo with a much longer title that certainly wraps to three lines at the narrow width',
  'Bravo with a very long title that wraps onto three lines even at eight hundred pixels wide, because it goes on and on describing the entry in great detail and still more words follow after that'];
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  const failures = [];
  try {
    for (const width of [375, 600, 719, 800]) for (const bravo of titles) {
      const touch = width === 375;
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(bravo => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let ids = 'abcdefghijkl'.split(''); const listeners = []; let version = 1; window.__pinned = [];
        window.__raise = s => { ids = [s, ...ids.filter(id => id !== s)]; version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const title = s => s === 'i' ? bravo : 'Entry ' + s.toUpperCase();
        const standing = (subject, i) => ({ subject, title: title(subject), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 12, split: true, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: title(subject), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pin-as') { window.__pinned.push(args.subject); version++; return { ok: 'pin:1' }; }
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: [] })) };
          return { ok: [] };
        } };
      }, bravo);
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = page.locator('[data-ladder-subject="i"]'); await row.locator('.pin-action').waitFor();
      await row.evaluate(node => node.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
      await page.evaluate(() => window.__raise('l')); // Bravo goes down one place
      await row.locator('.movement').waitFor({ timeout: 3000 });
      await page.waitForTimeout(500); // order animation (450 ms) done, label still shown (1500 ms)
      const seen = await row.evaluate(li => {
        const label = li.querySelector('.movement').getBoundingClientRect();
        const hit = r => Math.min(label.right, r.right) - Math.max(label.left, r.left) > .5 && Math.min(label.bottom, r.bottom) - Math.max(label.top, r.top) > .5;
        const range = document.createRange(); range.selectNodeContents(li.querySelector('.ladder-toggle'));
        const pin = li.querySelector('.pin-action').getBoundingClientRect();
        const top = document.elementFromPoint(pin.left + pin.width / 2, pin.top + pin.height / 2);
        return { title: Array.from(range.getClientRects()).some(hit), pin: hit(pin), pinOnTop: !!top && !!top.closest('.pin-action') };
      });
      const box = await row.locator('.pin-action').boundingBox();
      if (touch) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(400);
      const pinned = await page.evaluate(() => window.__pinned.join(','));
      if (seen.title || seen.pin || !seen.pinOnTop || pinned !== 'i')
        failures.push(`${width}px, ${bravo.length}-char title: label over title ${seen.title}, over Pin ${seen.pin}, Pin on top ${seen.pinOnTop}; tap pinned [${pinned}]`);
      await page.close();
    }
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('S644 movement label clear of title and Pin, and the Pin takes the tap, at 375 to 800 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
