/** S644 outcome 1: at desktop and mobile widths, the pin notice leaves the title and Pin in place (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
// Measured from origin/main ui/ with this fixture, Chromium at 375 and 1280 px.
const MAIN_ROWS = {
  375: {
    short: [
      { row: [301,182.66], title: [46.38,11.19,103.11,41.53], mark: [46.38,57.52,158.64,17], pin: [209.81,18.06,88,27.78], figures: [46.38,79.31,251.44,79.97] },
      { row: [301,182.66], title: [46.38,11.19,98.89,41.53], mark: [46.38,57.52,158.64,17], pin: [209.81,18.06,88,27.78], figures: [46.38,79.31,251.44,79.97] },
      { row: [301,182.66], title: [46.38,11.19,102.31,41.53], mark: [46.38,57.52,158.64,17], pin: [209.81,18.06,88,27.78], figures: [46.38,79.31,251.44,79.97] },
    ],
    long: [
      { row: [301,182.66], title: [46.38,11.19,103.11,41.53], mark: [46.38,57.52,158.64,17], pin: [209.81,18.06,88,27.78], figures: [46.38,79.31,251.44,79.97] },
      { row: [301,308.66], title: [46.38,11.19,158.64,167.53], mark: [46.38,183.52,158.64,17], pin: [209.81,81.06,88,27.78], figures: [46.38,205.31,251.44,79.97] },
      { row: [301,182.66], title: [46.38,11.19,102.31,41.53], mark: [46.38,57.52,158.64,17], pin: [209.81,18.06,88,27.78], figures: [46.38,79.31,251.44,79.97] },
    ],
  },
  1280: {
    short: [
      { row: [857.22,76.09], title: [46.38,11.19,321.05,41.53], mark: [377.02,23.45,58.11,17], pin: [444.72,18.06,88,27.78], figures: [542.31,23.45,311.72,17] },
      { row: [857.22,76.09], title: [46.38,11.19,318.7,41.53], mark: [374.67,23.45,58.11,17], pin: [442.38,18.06,88,27.78], figures: [539.97,23.45,314.06,17] },
      { row: [857.22,76.09], title: [46.38,11.19,322.22,41.53], mark: [378.19,23.45,58.11,17], pin: [445.89,18.06,88,27.78], figures: [543.48,23.45,310.55,17] },
    ],
    long: [
      { row: [857.22,76.09], title: [46.38,11.19,321.05,41.53], mark: [377.02,23.45,58.11,17], pin: [444.72,18.06,88,27.78], figures: [542.31,23.45,311.72,17] },
      { row: [857.22,76.09], title: [46.38,11.19,318.7,41.53], mark: [374.67,23.45,58.11,17], pin: [442.38,18.06,88,27.78], figures: [539.97,23.45,314.06,17] },
      { row: [857.22,76.09], title: [46.38,11.19,322.22,41.53], mark: [378.19,23.45,58.11,17], pin: [445.89,18.06,88,27.78], figures: [543.48,23.45,310.55,17] },
    ],
  },
};
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()) });
  try {
    for (const width of [375, 1280]) for (const longTitle of [false, true]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(longTitle => {
        const frame = { title: 'Forty items', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const ids = ['a', 'b', 'c']; let pinned = ['a']; window.__refusePin = false;
        const title = i => longTitle && i === 1 ? 'A very long civic project title that fills the standing row and keeps going for another sentence' : `Item 0${i}`;
        const row = (s, i) => ({ subject: s, title: title(i), 'fused-milli': 700 - i * 100, 'tier-label': '', 'strength-milli': 2130 - i * 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 9, split: false, certainty: 'likely', 'low-milli': 72, 'high-milli': 983, places: [] });
        window.watane = { on: () => {}, call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 3 }] };
          if (name === 'api.entries') return { ok: ids.map((s, i) => ({ subject: s, title: title(i), body: '', included: true })) };
          if (name === 'api.standings') return { ok: ids.map(row) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pinned') return { ok: pinned };
          if (name === 'api.pin-as') { if (window.__refusePin) return { err: 'not_granted' }; pinned = args.pinned ? [args.subject] : []; return { ok: 'att:1' }; }
          if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
          if (name === 'api.prefer-as') return { err: 'not_granted' };
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned.includes(entry) ? [{ id: 'att:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
          return { ok: [] };
        } };
      }, longTitle);
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const alpha = page.locator('.ladder > li').nth(0).locator('.pin-action');
      const bravo = page.locator('.ladder > li').nth(1).locator('.pin-action');
      const below = page.locator('.ladder > li').nth(2).locator('.pin-action');
      await bravo.waitFor(); await page.waitForTimeout(500); await alpha.scrollIntoViewIfNeeded();
      await bravo.evaluate(node => { const r = node.getBoundingClientRect(); window.scrollBy(0, r.bottom - innerHeight + 20); });
      const rects = async () => Promise.all([alpha.boundingBox(), bravo.boundingBox(), below.boundingBox()]);
      const before = await rects();
      const geometry = await page.locator('.standings > li').evaluateAll(rows => rows.map(row => {
        const box = row.getBoundingClientRect();
        const rect = selector => { const r = row.querySelector(selector).getBoundingClientRect(); return [r.x - box.x, r.y - box.y, r.width, r.height].map(n => Math.round(n * 100) / 100); };
        return { row: [box.width, box.height].map(n => Math.round(n * 100) / 100), title: rect('.ladder-toggle'), mark: rect('.pin-mark'), pin: rect('.pin-action'), figures: rect('.figures') };
      }));
      const expectedRows = MAIN_ROWS[width][longTitle ? 'long' : 'short'];
      for (let i = 0; i < geometry.length; i++) for (const part of ['row', 'title', 'mark', 'pin', 'figures'])
        for (let j = 0; j < geometry[i][part].length; j++)
          if (Math.abs(geometry[i][part][j] - expectedRows[i][part][j]) > .1)
            throw new Error(`${width}px ${longTitle ? 'long' : 'short'} row ${i} ${part}[${j}] differs from main: ${geometry[i][part][j]} vs ${expectedRows[i][part][j]}`);
      await alpha.click();
      await page.locator('.ladder > li').nth(0).locator('.notice').waitFor({ timeout: 5000 });
      const afterUnpin = await rects();
      const inside = async (notice, scope) => notice.evaluate((node, selector) => {
        const box = node.getBoundingClientRect(), parent = node.closest(selector).getBoundingClientRect();
        return box.left >= parent.left - .1 && box.right <= parent.right + .1 && box.top >= parent.top - .1 && box.bottom <= parent.bottom + .1;
      }, scope);
      if (!await inside(page.locator('.ladder > li').nth(0).locator('.notice'), 'li[data-ladder-subject]')) throw new Error(`Unpin notice left Alpha row at ${width}px`);
      const bravoHit = await bravo.evaluate(node => { const r = node.getBoundingClientRect(); return document.elementFromPoint(r.left+r.width/2, r.top+r.height/2)?.closest('.pin-action') === node; });
      if (!bravoHit) throw new Error(`Bravo covered after Alpha unpin at ${width}px`);
      if (process.env.S644_CAPTURE) await page.screenshot({ path: path.join(__dirname, `S644-bottom-${width}.png`) });
      await bravo.click();
      const pinNotice = page.locator('.ladder > li').nth(1).locator('.notice');
      await pinNotice.waitFor({ timeout: 5000 });
      const noteSize = await pinNotice.evaluate(note => ({ height: note.getBoundingClientRect().height, scroll: note.scrollHeight, client: note.clientHeight, row: note.closest('li').getBoundingClientRect().height, retract: note.querySelector('button').getBoundingClientRect().height }));
      // Main's Counted notice and Retract are 56.125 and 38.53125 px in this fixture.
      if (Math.abs(noteSize.height - 56.125) > .1 || Math.abs(noteSize.retract - 38.53125) > .1 || noteSize.height >= noteSize.row || noteSize.scroll > noteSize.client + 1)
        throw new Error(`Counted notice clipped, row-sized, or Retract resized at ${width}px: ${JSON.stringify(noteSize)}`);
      const afterPin = await rects();
      if (!await inside(page.locator('.ladder > li').nth(1).locator('.notice'), 'li[data-ladder-subject]')) throw new Error(`Pin notice left Bravo row at ${width}px`);
      await page.waitForTimeout(2000);
      const afterTwoSeconds = await rects();
      for (const [phase, boxes] of [['unpin', afterUnpin], ['pin', afterPin], ['two seconds', afterTwoSeconds]]) {
        for (let i = 0; i < 3; i++) for (const key of ['x', 'y', 'width', 'height'])
          if (Math.abs(before[i][key] - boxes[i][key]) > 0.01)
            throw new Error(`${phase} moved control ${i} ${key} at ${width}: ${before[i][key]} -> ${boxes[i][key]}`);
      }
      await page.evaluate(() => { window.__refusePin = true; });
      await below.click();
      const refusal = page.locator('.ladder > li').nth(2).locator('[role=alert]');
      await refusal.waitFor();
      if (!await inside(refusal, 'li[data-ladder-subject]')) throw new Error(`Pin refusal left its row at ${width}px`);
      const ownControlsClear = await page.locator('.ladder > li').nth(2).evaluate(row => {
        return ['.ladder-toggle', '.pin-action'].every(selector => {
          const node = row.querySelector(selector), box = node.getBoundingClientRect();
          return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest(selector) === node;
        });
      });
      if (!ownControlsClear) throw new Error(`Pin refusal covered its own title or Pin at ${width}px`);
      const comparison = page.locator('.compare .pair button').first();
      const equal = page.locator('.compare .equal');
      await comparison.scrollIntoViewIfNeeded();
      const comparisonBefore = await Promise.all([comparison.boundingBox(), equal.boundingBox()]);
      await comparison.click();
      const comparisonRefusal = page.locator('.compare [role=alert]');
      await comparisonRefusal.waitFor();
      if (!await inside(comparisonRefusal, 'section.compare')) throw new Error(`Comparison refusal left its card at ${width}px`);
      const comparisonAfter = await Promise.all([comparison.boundingBox(), equal.boundingBox()]);
      for (let i = 0; i < 2; i++) for (const key of ['x', 'y', 'width', 'height'])
        if (Math.abs(comparisonBefore[i][key] - comparisonAfter[i][key]) > .01)
          throw new Error(`Comparison moved control ${i} ${key} at ${width}px`);
      await page.close();
    }
    console.log('S644 Alpha unpin and Bravo pin: 0 px movement through two seconds at 375 and 1280 px');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
