/** S644 F5.1 red: at <=719 px the complete visible short movement label fits, while one live region exposes the full words. */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  const failures = [];
  try {
    for (const width of [375, 430, 600, 719, 800, 1280]) for (const places of [1, 2, 10, 25]) {
      const touch = width <= 430;
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(() => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let ids = Array.from({ length: 26 }, (_, i) => `e${i}`), version = 1; const listeners = [];
        window.__sink = places => { ids = [...ids.slice(1, places + 1), 'e0', ...ids.slice(places + 1)]; version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const title = subject => subject === 'e0' ? 'Rebuild the volunteer rota so weekend shifts are shared fairly across all the neighbourhood teams this spring' : `Entry ${subject.toUpperCase()}`;
        const standing = (subject, i) => ({ subject, title: title(subject), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async name => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: title(subject), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: [] })) };
          return { ok: [] };
        } };
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = page.locator('[data-ladder-subject="e0"]'); await row.locator('.pin-action').waitFor();
      await page.evaluate(places => window.__sink(places), places);
      const label = row.locator('.movement'); await label.waitFor({ timeout: 3000 });
      const measured = await label.evaluate((node, width) => {
        const word = node.querySelector('.movement-word');
        return { visible: width <= 719 ? node.firstElementChild.innerText.trim() : node.innerText.trim(), scroll: node.scrollWidth, client: node.clientWidth,
          role: node.getAttribute('role'), ariaLabel: node.getAttribute('aria-label'), hiddenChildren: [...node.children].filter(child => child.hasAttribute('aria-hidden')).length,
          wordWidth: word.getBoundingClientRect().width, wordDisplay: getComputedStyle(word).display, text: node.textContent.trim() };
      }, width);
      const full = `Down ${places} ${places === 1 ? 'place' : 'places'}`;
      const snapshot = await label.ariaSnapshot();
      if (measured.visible !== (width <= 719 ? `Down ${places}` : full) || measured.scroll > measured.client + .5 || measured.role !== 'status' || measured.ariaLabel !== null || measured.hiddenChildren || measured.wordDisplay === 'none' || (width <= 719 && measured.wordWidth > 1) || measured.text !== full || snapshot.trim() !== `- status: ${full}`)
        failures.push(`${width}px, ${places} places: ${JSON.stringify({ ...measured, snapshot, full })}`);
      if (process.env.S644_CAPTURE && places === 10 && width === 375) {
        await row.scrollIntoViewIfNeeded();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(__dirname, 'S644-movement-375.png') });
      }
      await page.close();
    }
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('S644 short movement text fits at 375 to 719 px for 1, 2, 10 and 25 places; the plain-text status is complete at every width');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
