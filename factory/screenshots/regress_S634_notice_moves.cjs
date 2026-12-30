/** S634 r1: moved pin and prior notices remain in view, owned by design/TECHNICAL.md section 6. */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../../ui');
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const server = http.createServer((request, response) => {
  const file = path.join(root, request.url === '/' ? 'index.html' : request.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  response.end(fs.readFileSync(file));
});

async function check(browser, scenario, width, port, wheel = false) {
  const page = await browser.newPage({ viewport: { width, height: 740 } });
  await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.addInitScript(({ scenario }) => {
    const ids = Array.from({ length: 30 }, (_, index) => `e${index}`);
    const frame = { title: 'What next?', criterion: 'More useful', open: true, 'top-k': 2,
      'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
    let saved = false;
    const row = subject => ({ subject, title: subject, 'fused-milli': null, 'tier-label': '',
      'strength-milli': null, 'prior-milli': null, 'prior-label': '', 'prior-source': '',
      comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] });
    window.watane = { on: () => {}, call: async (name, args) => {
      if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 30 }] };
      if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject, body: '', included: true })) };
      if (name === 'api.chosen-prior') return { ok: scenario === 'prior' ? 'stated' : 'none' };
      if (name === 'api.standings') {
        if (saved) await new Promise(resolve => setTimeout(resolve, 800));
        return { ok: (saved ? [ids[29], ...ids.slice(0, 29)] : ids).map(row) };
      }
      if (name === 'api.pinned') return { ok: saved && scenario === 'pin' ? [ids[29]] : [] };
      if (name === 'api.pin-as' || name === 'api.prior-as') { saved = true; return { ok: 'att:1' }; }
      return { ok: [] };
    } };
  }, { scenario });
  try {
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.locator('.sidebar button').first().click();
    if (scenario === 'pin') {
      const pin = page.locator('[data-ladder-subject="e29"] .pin-action');
      await pin.focus(); await page.keyboard.press('Enter');
    } else {
      const prior = page.locator('.prior-row[data-subject="e29"]');
      await prior.locator('input[type="number"]').fill('990');
      await prior.getByRole('button', { name: 'Save prior' }).focus();
      await page.keyboard.press('Enter');
    }
    let wheelY = 0;
    if (wheel) {
      await page.waitForTimeout(325);
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(50);
      wheelY = await page.evaluate(() => scrollY);
    }
    const notice = scenario === 'pin' ? page.locator('[data-ladder-subject="e29"] .notice') : page.locator('.prior-row[data-subject="e29"] .notice');
    await notice.waitFor();
    await page.waitForTimeout(1400);
    if (wheel) {
      const after = await page.evaluate(() => scrollY);
      if (after < wheelY - 80) throw new Error(`${scenario} at ${width} px pulled the person back from ${wheelY} to ${after}`);
      return;
    }
    const box = await notice.evaluate(node => { const rect = node.getBoundingClientRect(); return { top: rect.top, bottom: rect.bottom, height: innerHeight }; });
    if (box.top < 0 || box.bottom > box.height) throw new Error(`${scenario} notice at ${width} px left the viewport: ${JSON.stringify(box)}`);
    const focused = await page.evaluate(() => ({ label: document.activeElement?.getAttribute('aria-label'), text: document.activeElement?.textContent?.trim() }));
    if (scenario === 'pin' && focused.label !== 'Pin e29') throw new Error(`pin focus moved at ${width} px: ${JSON.stringify(focused)}`);
    if (scenario === 'prior' && focused.text !== 'Save prior') throw new Error(`prior focus moved at ${width} px: ${JSON.stringify(focused)}`);
  } finally { await page.close(); }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN || (require('fs').existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()) });
  try {
    for (const [scenario, width] of [['pin', 375], ['pin', 1280], ['prior', 375]]) {
      await check(browser, scenario, width, server.address().port);
    }
    for (const width of [375, 1280]) await check(browser, 'pin', width, server.address().port, true);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
