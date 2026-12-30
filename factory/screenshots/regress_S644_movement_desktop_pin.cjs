/** S644: at 1280 px a movement label coming and going shifts Pin no farther sideways than on main. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const repo = path.join(__dirname, '../..');
const root = path.resolve(process.argv[2] || path.join(repo, 'ui'));
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const serve = site => http.createServer((req, res) => {
  const file = path.join(site, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(site) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file));
});
(async () => {
  const mainDir = fs.mkdtempSync(path.join(os.tmpdir(), 's644-main-pin-'));
  const archive = execFileSync('git', ['archive', 'df6e4e27f5cd5dac96c544b197e64f51009846d4', 'ui'], { cwd: repo });
  const unpack = spawnSync('tar', ['-x', '-C', mainDir], { input: archive });
  if (unpack.status !== 0) throw new Error(`Could not unpack main ui/: ${unpack.stderr}`);
  const sites = [serve(root), serve(path.join(mainDir, 'ui'))];
  await Promise.all(sites.map(site => new Promise(resolve => site.listen(0, '127.0.0.1', resolve))));
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    const positions = [];
    for (const site of sites) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
      await page.addInitScript(() => {
        const frame = { title: 'Board', criterion: 'What next?', open: true, 'top-k': 3, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
        let ids = 'abcdefghijkl'.split(''), version = 1; const listeners = [];
        window.__raise = () => { ids = [ids[11], ...ids.slice(0, 11)]; version++; listeners.forEach(cb => cb({ type: 'changed' })); };
        const title = subject => subject === 'i' ? 'Rebuild the volunteer rota so weekend shifts are shared fairly across all the neighbourhood teams this spring' : `Entry ${subject.toUpperCase()}`;
        const standing = (subject, i) => ({ subject, title: title(subject), 'fused-milli': 900 - i * 10, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 12, split: true, certainty: 'likely', 'low-milli': 400, 'high-milli': 800, places: [] });
        window.watane = { on: cb => listeners.push(cb), call: async name => {
          if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: ids.length }] };
          if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
          if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: title(subject), body: '', included: true })) };
          if (name === 'api.standings' || name === 'api.top') return { ok: ids.map(standing) };
          if (name === 'api.chosen-prior') return { ok: 'none' };
          if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: entry === 'i' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
          return { ok: [] };
        } };
      });
      await page.goto(`http://127.0.0.1:${site.address().port}/`);
      await page.locator('.sidebar button').first().click();
      const row = page.locator('[data-ladder-subject="i"]'), pin = row.locator('.pin-action'); await pin.waitFor();
      const before = (await pin.boundingBox()).x;
      await page.evaluate(() => window.__raise());
      const movement = row.locator('.movement'); await movement.waitFor();
      await page.waitForTimeout(500);
      const during = (await pin.boundingBox()).x;
      await movement.waitFor({ state: 'detached', timeout: 3000 });
      const after = (await pin.boundingBox()).x;
      positions.push({ before, during, after });
      await page.close();
    }
    const [slice, main] = positions;
    for (const phase of ['during', 'after']) {
      const sliceMove = slice[phase] - slice.before, mainMove = main[phase] - main.before;
      if (Math.abs(sliceMove) > Math.abs(mainMove) + .5)
        throw new Error(`1280px Pin shifted sideways at ${phase}: slice ${sliceMove.toFixed(2)} px, main ${mainMove.toFixed(2)} px`);
    }
    console.log(`S644 1280px Pin x before/during/after: slice ${Object.values(slice).map(x => x.toFixed(2)).join('/')}, main ${Object.values(main).map(x => x.toFixed(2)).join('/')}`);
  } finally { await browser.close(); sites.forEach(site => site.close()); fs.rmSync(mainDir, { recursive: true, force: true }); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
