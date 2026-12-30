/** S644 P3.4: kept standing rows do not add reads on a changed-board refresh compared with origin/main. */
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const os = require('os'); const { execFileSync, spawnSync } = require('child_process');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serve = root => http.createServer((req, res) => { const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file)); });
(async () => {
  const mainDir = fs.mkdtempSync(path.join(os.tmpdir(), 's644-main-calls-'));
  const archive = execFileSync('git', ['archive', 'df6e4e27f5cd5dac96c544b197e64f51009846d4', 'ui'], { cwd: path.join(__dirname, '../..') });
  const unpack = spawnSync('tar', ['-x', '-C', mainDir], { input: archive });
  if (unpack.status !== 0) throw new Error(`Could not unpack pinned main ui/: ${unpack.stderr}`);
  const sites = [serve(root), serve(path.join(mainDir, 'ui'))];
  await Promise.all(sites.map(site => new Promise(resolve => site.listen(0, '127.0.0.1', resolve))));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    const measurements = [];
    for (const site of sites) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(() => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        const ids = Array.from({ length: 18 }, (_, i) => 'e' + i); const listeners = []; let mark = '1:1'; window.__calls = [];
        window.__emit = part => { mark = part === 'sibling' ? '2:2' : '1:2'; listeners.forEach(cb => cb({ type: 'changed' })); };
        const standing = (subject, i) => ({ subject, title: subject, 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async name => {
          window.__calls.push(name);
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
          if (name === 'api.view-version') return { ok: { mark, 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject, body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: [] })) };
          return { ok: [] };
        } };
      });
      await page.goto(`http://127.0.0.1:${site.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const detail = page.locator('[data-ladder-subject="e8"] .ladder-toggle'); await detail.waitFor(); await detail.click();
      await page.waitForTimeout(200);
      await page.evaluate(() => { window.__calls = []; window.__emit('board'); });
      await page.waitForTimeout(900);
      const names = await page.evaluate(() => window.__calls);
      measurements.push({ total:names.length, inspect:names.filter(name => name === 'api.inspect').length, names });
      await page.close();
    }
    const [slice, main] = measurements;
    console.log(`S644 selected-board refresh with one detail open: slice ${slice.total} calls (${slice.inspect} inspect), main ${main.total} calls (${main.inspect} inspect)`);
    if (slice.total > main.total || slice.inspect > main.inspect) throw new Error(`slice adds calls: ${JSON.stringify(measurements)}`);
  } finally { await browser.close(); sites.forEach(site => site.close()); fs.rmSync(mainDir, { recursive:true, force:true }); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
