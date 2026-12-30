/** S644 outcome 1: at desktop and mobile widths, the pin notice leaves the title and Pin in place (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const os = require('os'); const { execFileSync, spawnSync } = require('child_process');
const serve = root => http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  const mainDir = fs.mkdtempSync(path.join(os.tmpdir(), 's644-main-'));
  const archive = execFileSync('git', ['archive', 'origin/main', 'ui'], { cwd: path.join(__dirname, '../..') });
  const unpack = spawnSync('tar', ['-x', '-C', mainDir], { input: archive });
  if (unpack.status !== 0) throw new Error(`Could not unpack origin/main ui/: ${unpack.stderr}`);
  const server = serve(root), mainServer = serve(path.join(mainDir, 'ui'));
  await Promise.all([server, mainServer].map(site => new Promise(resolve => site.listen(0, '127.0.0.1', resolve))));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()) });
  try {
    for (const width of [375, 1280]) for (const longTitle of [false, true]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      const mainPage = await browser.newPage({ viewport: { width, height: 800 } });
      for (const target of [page, mainPage]) {
      await target.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await target.addInitScript(longTitle => {
        const frame = { title: 'Forty items', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const ids = ['a', 'b', 'c']; let pinned = ['a']; window.__refusePin = false;
        const title = i => longTitle && i === 1 ? 'A very long civic project title that fills the standing row and keeps going for another sentence' : `Item 0${i}`;
        const row = (s, i) => ({ subject: s, title: title(i), 'fused-milli': 700 - i * 100, 'tier-label': '', 'strength-milli': 2130 - i * 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 9, split: false, certainty: 'likely', 'low-milli': 72, 'high-milli': 983, places: [] });
        window.watane = { on: () => {}, call: async (name, args) => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
          if (name === 'api.entries') return { ok: ids.map((s, i) => ({ subject: s, title: title(i), body: '', included: true })) };
          if (name === 'api.standings') return { ok: ids.map(row) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.pinned') return { ok: pinned };
          if (name === 'api.pin-as') { if (window.__refusePin) return { err: 'not_granted' }; pinned = args.pinned ? [args.subject] : []; return { ok: 'att:1' }; }
          if (name === 'api.retract-as') { pinned = []; return { ok: null }; }
          if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
          if (name === 'api.prefer-as') return { err: 'not_granted' };
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: pinned.includes(entry) ? [{ id: 'att:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
          return { ok: [] };
        } };
      }, longTitle);
      }
      await Promise.all([[page, server], [mainPage, mainServer]].map(async ([target, site]) => {
        await target.goto(`http://127.0.0.1:${site.address().port}/`);
        await target.locator('.sidebar button').first().click();
        await target.locator('.standings .pin-action').nth(1).waitFor();
      }));
      const alpha = page.locator('.ladder > li').nth(0).locator('.pin-action');
      const bravo = page.locator('.ladder > li').nth(1).locator('.pin-action');
      const below = page.locator('.ladder > li').nth(2).locator('.pin-action');
      await bravo.waitFor(); await page.waitForTimeout(500); await alpha.scrollIntoViewIfNeeded();
      await bravo.evaluate(node => { const r = node.getBoundingClientRect(); window.scrollBy(0, r.bottom - innerHeight + 20); });
      const rects = async () => Promise.all([alpha.boundingBox(), bravo.boundingBox(), below.boundingBox()]);
      const before = await rects();
      const measureRows = target => target.locator('.standings > li').evaluateAll(rows => rows.map(row => {
        const box = row.getBoundingClientRect();
        const rect = selector => { const r = row.querySelector(selector).getBoundingClientRect(); return [r.x - box.x, r.y - box.y, r.width, r.height]; };
        return { row: [box.width, box.height], title: rect('.ladder-toggle'), mark: rect('.pin-mark'), pin: rect('.pin-action'), figures: rect('.figures') };
      }));
      const [geometry, expectedRows] = await Promise.all([measureRows(page), measureRows(mainPage)]);
      for (let i = 0; i < geometry.length; i++) for (const part of ['row', 'title', 'mark', 'pin', 'figures'])
        for (let j = 0; j < geometry[i][part].length; j++)
          if (Math.abs(geometry[i][part][j] - expectedRows[i][part][j]) > 0.1)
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
      await mainPage.locator('.ladder > li').nth(0).locator('.pin-action').click();
      await mainPage.locator('.ladder > li').nth(1).locator('.pin-action').click();
      const mainNotice = mainPage.locator('.ladder > li').nth(1).locator('.notice'); await mainNotice.waitFor();
      const mainNoteSize = await mainNotice.evaluate(note => ({ height: note.getBoundingClientRect().height, retract: note.querySelector('button').getBoundingClientRect().height }));
      if (Math.abs(noteSize.height - mainNoteSize.height) > 0.1 || Math.abs(noteSize.retract - mainNoteSize.retract) > 0.1 || noteSize.height >= noteSize.row || noteSize.scroll > noteSize.client + 1)
        throw new Error(`Counted notice clipped, row-sized, or Retract resized at ${width}px: ${JSON.stringify({ noteSize, mainNoteSize })}`);
      await mainPage.close();
      const afterPin = await rects();
      if (!await inside(page.locator('.ladder > li').nth(1).locator('.notice'), 'li[data-ladder-subject]')) throw new Error(`Pin notice left Bravo row at ${width}px`);
      await page.waitForTimeout(2000);
      const afterTwoSeconds = await rects();
      for (const [phase, boxes] of [['unpin', afterUnpin], ['pin', afterPin], ['two seconds', afterTwoSeconds]]) {
        for (let i = 0; i < 3; i++) for (const key of ['x', 'y', 'width', 'height'])
          if (Math.abs(before[i][key] - boxes[i][key]) > 0.01)
            throw new Error(`${phase} moved control ${i} ${key} at ${width}: ${before[i][key]} -> ${boxes[i][key]}`);
      }
      const retractButton = pinNotice.locator('button');
      await retractButton.scrollIntoViewIfNeeded();
      const beforeRetract = await rects();
      await retractButton.focus();
      await retractButton.press('Enter');
      await pinNotice.filter({ hasText: 'Retracted.' }).waitFor();
      const focusedAfterRetract = await page.evaluate(() => document.activeElement?.closest('[data-ladder-subject]')?.dataset.ladderSubject === 'b' && document.activeElement?.matches('.pin-action'));
      if (!focusedAfterRetract) throw new Error(`Retract did not return focus to Bravo Pin at ${width}px`);
      const afterRetract = await rects();
      for (let i = 0; i < 3; i++) for (const key of ['x', 'y', 'width', 'height'])
        if (Math.abs(beforeRetract[i][key] - afterRetract[i][key]) > .01)
          throw new Error(`Retract moved control ${i} ${key} at ${width}px`);
      if (await page.locator('.ladder > li').nth(1).locator('.ladder-detail').count())
        throw new Error(`Retract opened Bravo row at ${width}px`);
      await page.evaluate(() => { window.__refusePin = true; });
      await below.click();
      const refusal = page.locator('.ladder > li').nth(2).locator('[role=alert]');
      await refusal.waitFor({ timeout: 5000 });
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
  } finally { await browser.close(); server.close(); mainServer.close(); fs.rmSync(mainDir, { recursive: true, force: true }); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
