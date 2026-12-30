/** S644: the movement label stays within its own figures above its own figures with an open detail, and yields to the row notice, across short and wrapped titles (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
const sixTitle = 'Rebuild the volunteer rota so weekend shifts are shared fairly across all the neighbourhood teams this spring and their teams';
const titles = ['Bravo', 'Bravo with a title that wraps to two lines here', 'Bravo with a much longer title that certainly wraps to three lines at the narrow width',
  'Bravo with a very long title that wraps onto three lines even at eight hundred pixels wide, because it goes on and on describing the entry in great detail and still more words follow after that'];
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  const failures = []; const lineCounts = new Set();
  try {
    for (const width of [375, 430, 600, 719, 800]) for (const bravo of [titles[0], titles[2], sixTitle]) for (const split of [false, true]) for (const pinned of [false, true]) {
      const touch = width === 375;
      const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: touch, isMobile: touch });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(({ bravo, split, pinned }) => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let ids = 'abcdefghijkl'.split(''); const listeners = []; let version = 1; let ownPin = pinned; window.__pinned = [];
        window.__raise = s => { ids = [s, ...ids.filter(id => id !== s)]; version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const title = s => s === 'i' ? bravo : 'Entry ' + s.toUpperCase();
        const standing = (subject, i) => ({ subject, title: title(subject), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 12, split, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: title(subject), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pin-as') { window.__pinned.push(args.subject); ownPin = args.pinned; version++; return { ok: 'pin:1' }; }
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: ownPin && entry === 'i' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
          return { ok: [] };
        } };
      }, { bravo, split, pinned });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = page.locator('[data-ladder-subject="i"]'); await row.locator('.pin-action').waitFor();
      await row.evaluate(node => node.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
      const beforeHeight = await row.evaluate(node => node.getBoundingClientRect().height);
      await page.evaluate(() => window.__raise('l')); // Bravo goes down one place
      await row.locator('.movement').waitFor({ timeout: 3000 });
      await page.waitForTimeout(500); // order animation (450 ms) done, label still shown (1500 ms)
      const seen = await row.evaluate(li => {
        const label = li.querySelector('.movement').getBoundingClientRect();
        const hit = r => Math.min(label.right, r.right) - Math.max(label.left, r.left) > .5 && Math.min(label.bottom, r.bottom) - Math.max(label.top, r.top) > .5;
        const range = document.createRange(); range.selectNodeContents(li.querySelector('.ladder-toggle'));
        const pin = li.querySelector('.pin-action').getBoundingClientRect();
        const mark = li.querySelector('.pin-mark').getBoundingClientRect();
        const metrics = li.querySelector('.standing-metrics').getBoundingClientRect();
        const labelNode = li.querySelector('.movement');
        const fragments = Array.from(range.getClientRects());
        const visibleTextHits = [];
        const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const text = walker.currentNode, parent = text.parentElement;
          if (!text.textContent.trim() || parent.closest('.movement') || getComputedStyle(parent).visibility === 'hidden') continue;
          const word = document.createRange(); word.selectNodeContents(text);
          if (Array.from(word.getClientRects()).some(hit)) visibleTextHits.push(text.textContent.trim());
        }
        const figures = li.querySelector('.figures').getBoundingClientRect();
        const markVisible = getComputedStyle(li.querySelector('.pin-mark')).visibility === 'visible';
        const top = document.elementFromPoint(pin.left + pin.width / 2, pin.top + pin.height / 2);
        return { title: fragments.some(hit), pin: hit(pin), mark: hit(mark), pinOnTop: !!top && !!top.closest('.pin-action'), anchored: label.left >= metrics.left - .5 && label.right <= metrics.right + .5 && Math.abs(label.bottom - metrics.top) <= .5, figures: hit(figures), visibleTextHits, markVisible, pointer: getComputedStyle(labelNode).pointerEvents, status: labelNode.getAttribute('role') === 'status', visible: matchMedia('(max-width:719px)').matches ? labelNode.firstElementChild.innerText.trim() : labelNode.innerText.trim(), notClipped: labelNode.scrollWidth <= labelNode.clientWidth + .5, fullText: labelNode.textContent.trim() === 'Down 1 place', lines: new Set(fragments.map(r => Math.round(r.top))).size };
      });
      lineCounts.add(seen.lines);
      const afterHeight = await row.evaluate(node => node.getBoundingClientRect().height);
      if (seen.title || seen.pin || seen.mark || seen.figures || seen.visibleTextHits.length || !seen.pinOnTop || !seen.anchored || seen.markVisible !== pinned || seen.pointer !== 'none' || !seen.status || !seen.fullText || !seen.notClipped || seen.visible !== (width <= 719 ? 'Down 1' : 'Down 1 place') || Math.abs(afterHeight - beforeHeight) > .1)
        failures.push(`${width}px, ${bravo.length}-char title, split=${split}, pinned=${pinned}: ${JSON.stringify({ ...seen, beforeHeight, afterHeight })}`);
      if (width === 430 && bravo === sixTitle && split && pinned) {
        console.log(`S644 long title at 430 px: ${seen.lines} visible lines`);
        if (seen.lines !== 6) failures.push(`430px title has ${seen.lines} lines, expected six`);
        if (process.env.S644_CAPTURE) await page.screenshot({ path: path.join(__dirname, 'S644-movement-six-lines-430.png') });
      }
      await row.locator('.ladder-toggle').click();
      await row.locator('.ladder-detail').waitFor();
      const overDetail = await row.evaluate(li => {
        const a = li.querySelector('.movement').getBoundingClientRect(), b = li.querySelector('.ladder-detail').getBoundingClientRect();
        return Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5;
      });
      if (overDetail) failures.push(`${width}px, ${bravo.length}-char title, split=${split}, pinned=${pinned}: label moved over open detail`);
      const box = await row.locator('.pin-action').boundingBox();
      if (touch) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const notice = row.locator('.notice[role="status"]'); await notice.waitFor();
      const priority = await row.evaluate(li => ({ label: li.querySelector('.movement') ? getComputedStyle(li.querySelector('.movement')).visibility : 'gone', notice: !!li.querySelector('.notice[role="status"]') }));
      const pressedSubjects = await page.evaluate(() => window.__pinned.join(','));
      if (pressedSubjects !== 'i' || !priority.notice || priority.label !== 'hidden')
        failures.push(`${width}px, ${bravo.length}-char title, split=${split}, pinned=${pinned}: pin/notice priority ${JSON.stringify({ pressedSubjects, priority })}`);
      await page.close();
    }
    if (![1, 3, 6].every(lines => lineCounts.has(lines))) failures.push(`missing 1, 3 or 6 line title: ${[...lineCounts].join(', ')}`);
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('S644 movement label clears visible text and controls above its figures, and yields to the notice at 375 to 800 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
