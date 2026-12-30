/** S634 r3: answering the last available pair must not move the "Counted" Retract under the pointer that just answered, design/TECHNICAL.md section 6. */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
async function trial(browser, width, at) {
  const page = await browser.newPage({ viewport: { width, height: 740 } });
  await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.addInitScript(() => {
    const frame = { title: 'Duo', criterion: 'More useful now', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
    let answered = false;
    const row = s => ({ subject: s, title: `Item ${s}`, 'fused-milli': null, 'tier-label': '', 'strength-milli': null, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] });
    window.calls = [];
    window.watane = { on: () => {}, call: async (name, args) => {
      window.calls.push(name);
      if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
      if (name === 'api.entries') return { ok: ['a', 'b'].map(s => ({ subject: s, title: `Item ${s}`, body: '', included: true })) };
      if (name === 'api.next-pairs') return { ok: answered ? [] : [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
      if (name === 'api.standings') return { ok: ['a', 'b'].map(row) };
      if (name === 'api.chosen-prior') return { ok: 'none' };
      if (name === 'api.prefer-as') { answered = true; return { ok: 'att:1' }; }
      if (name === 'api.retract-as') { answered = false; return { ok: null }; }
      return { ok: [] };
    } };
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.locator('.sidebar button').first().click();
  const first = page.locator('.compare .pair button').first();
  await first.waitFor(); await first.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  const box = await first.boundingBox(); const x = box.x + box.width * at, y = box.y + box.height / 2;
  await page.mouse.click(x, y);
  await page.locator('.compare .notice').waitFor(); await page.waitForTimeout(1000);
  const under = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('button')?.textContent.trim() ?? '', [x, y]);
  await page.mouse.click(x, y); await page.waitForTimeout(500);
  const retracted = (await page.evaluate(() => window.calls)).includes('api.retract-as');
  await page.close();
  return (/^Retract/.test(under) || retracted) ? `${width} px at ${at * 100}% across A: second click lands on [${under}]; retract-as called: ${retracted}` : '';
}
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    const failures = [await trial(browser, 375, 0.5), await trial(browser, 1280, 0.8)].filter(Boolean);
    for (const failure of failures) console.error(`FAIL ${failure}`);
    if (failures.length) process.exitCode = 1;
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
