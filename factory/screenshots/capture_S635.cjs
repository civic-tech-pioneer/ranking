/** Repeatable S635 page captures with fixture data, owned by design/TECHNICAL.md section 6. */
const { chromium } = require('playwright');
const path = require('path');

const port = process.env.S635_SCREENSHOT_PORT || '4173';
const out = __dirname;

async function capture(browser, width, part, action, selector) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await page.route('**/watane.js', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.addInitScript(part => {
    let frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 2,
      'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
    let prior = 'none', answered = false, pin = false, tier = '', priorValue = null;
    const row = (subject, title) => ({ subject, title, 'fused-milli': 600, 'tier-label': tier,
      'strength-milli': 500, 'prior-milli': priorValue, 'prior-label': priorValue === null ? '' : 'Urgent',
      'prior-source': priorValue === null ? '' : 'ranking page', comparisons: 2, split: false,
      certainty: 'likely', 'low-milli': 400, 'high-milli': 700, places: tier ? [{ voice: 'self', place: 1, tier }] : [] });
    window.watane = { on: () => {}, call: async (name, args) => {
      if ({ 'compare-not-saved': 'api.prefer-as', 'pin-not-saved': 'api.pin-as', 'tier-not-saved': 'api.tier-as', 'prior-not-saved': 'api.prior-as' }[part] === name) return { err: 'storage_failed' };
      if (name === 'api.list') return window.__failRefresh ? { err: 'storage_failed' } : { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
      if (name === 'api.entries') return { ok: [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }] };
      if (name === 'api.entry-inspections') {
        const inspection = (value, id) => ({ id, author: 'self', voice: 'self', subject: 'a', value: Array.from(new TextEncoder().encode(value)), basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 });
        return { ok: [
          { entry: 'a', rows: [pin && inspection('in', 'pin:1'), tier && inspection(tier, 'tier:1'), priorValue !== null && inspection(JSON.stringify({ per_mille: priorValue, label: 'Urgent' }), 'prior:1')].filter(Boolean) },
          { entry: 'b', rows: [] },
        ] };
      }
      if (name === 'api.next-pairs') return { ok: answered ? [] : [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
      if (name === 'api.standings') return { ok: [row('a', 'Alpha'), row('b', 'Beta')] };
      if (name === 'api.chosen-prior') return { ok: prior };
      if (name === 'api.pinned') return { ok: pin ? ['a'] : [] };
      if (name === 'api.agent-voices') return { ok: ['agent:local/ranking/for:local/triage'] };
      if (name === 'api.prefer-as') { answered = true; return { ok: 'att:1' }; }
      if (name === 'api.pin-as') { pin = args.pinned; return { ok: 'att:2' }; }
      if (name === 'api.tier-as') { tier = args.tier; return { ok: 'att:3' }; }
      if (name === 'api.prior-as') { priorValue = args['per-mille']; return { ok: 'att:4' }; }
      if (name === 'api.choose-prior') { prior = args.prior; return { ok: null }; }
      if (name === 'api.set-frame') { frame = args.frame; return { ok: null }; }
      if (name === 'api.inspect' || name === 'api.pending-drafts' || name === 'api.attributions' || name === 'api.order' || name === 'api.top' || name === 'api.own') return { ok: [] };
      return { ok: null };
    } };
  }, part);
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.locator('.sidebar button').first().click();
  await page.locator('.compare').waitFor();
  await action(page);
  if (width === 375 && ['compare', 'pin', 'tier', 'prior'].includes(part)) {
    const note = page.locator(selector).locator('.notice').first();
    const visible = await note.evaluate(node => { const rect = node.getBoundingClientRect(); return rect.top >= 0 && rect.bottom <= innerHeight; });
    if (!visible) throw new Error(`${part} note was outside the 375 px viewport after the action`);
  }
  const element = page.locator(selector);
  await element.scrollIntoViewIfNeeded();
  await element.screenshot({ path: path.join(out, `S635-${part}-${width}.png`) });
  await page.close();
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  try {
    for (const width of [375, 1280]) {
      await capture(browser, width, 'compare', async page => {
        await page.locator('.compare .pair button').first().click();
        await page.locator('.compare .notice').waitFor();
      }, '.compare');
      await capture(browser, width, 'frame', async page => {
        await page.locator('.mod-agent-voices button').first().click();
        await page.locator('.mod-agent-voices button[aria-pressed="true"]').first().waitFor();
        await page.locator('input[type="number"]').first().fill('7');
      }, 'section.card:has(.mod-agent-voices)');
      await capture(browser, width, 'pin', async page => {
        await page.locator('.pin-action').first().click();
        await page.locator('.ladder .notice').waitFor();
      }, '.ladder li:first-child');
      await capture(browser, width, 'tier', async page => {
        await page.locator('select[aria-label="Prior"]').selectOption('tiers');
        await page.getByRole('button', { name: 'Place Alpha in tier A' }).click();
        await page.locator('.tier-board .notice').waitFor();
      }, 'section.card:has(.tier-board)');
      await capture(browser, width, 'prior', async page => {
        await page.locator('select[aria-label="Prior"]').selectOption('stated');
        await page.locator('.prior-row input[type="number"]').first().fill('725');
        await page.locator('.prior-row input:not([type="number"])').first().fill('Urgent');
        await page.locator('.prior-row button').first().click();
        await page.locator('.prior-row .notice').first().waitFor();
      }, '.prior-row:first-child');
      await capture(browser, width, 'tier-refresh-failed', async page => {
        await page.locator('select[aria-label="Prior"]').selectOption('tiers');
        await page.evaluate(() => { window.__failRefresh = true; });
        await page.getByRole('button', { name: 'Place Alpha in tier A' }).click();
        await page.getByText('Saved; the view could not refresh.').waitFor();
      }, 'section.card:has(.tier-board)');
      await capture(browser, width, 'prior-refresh-failed', async page => {
        await page.locator('select[aria-label="Prior"]').selectOption('stated');
        await page.locator('.prior-row input[type="number"]').first().fill('725');
        await page.locator('.prior-row input:not([type="number"])').first().fill('Urgent');
        await page.evaluate(() => { window.__failRefresh = true; });
        await page.locator('.prior-row button').first().click();
        await page.getByText('Saved; the view could not refresh.').waitFor();
      }, '.prior-row:first-child');
      await capture(browser, width, 'compare-not-saved', async page => {
        await page.locator('.compare .pair button').first().click();
        await page.getByText('Not saved: storage was unavailable. Try again.').waitFor();
      }, 'main > .error');
      await capture(browser, width, 'pin-not-saved', async page => {
        await page.locator('.pin-action').first().click();
        await page.getByText('Not saved: storage was unavailable. Try again.').waitFor();
      }, 'main > .error');
      await capture(browser, width, 'tier-not-saved', async page => {
        await page.locator('select[aria-label="Prior"]').selectOption('tiers');
        await page.getByRole('button', { name: 'Place Alpha in tier A' }).click();
        await page.getByText('Not saved: storage was unavailable. Try again.').waitFor();
      }, 'section.card:has(.tier-board)');
      await capture(browser, width, 'prior-not-saved', async page => {
        await page.locator('select[aria-label="Prior"]').selectOption('stated');
        await page.locator('.prior-row input[type="number"]').first().fill('725');
        await page.locator('.prior-row input:not([type="number"])').first().fill('Urgent');
        await page.locator('.prior-row button').first().click();
        await page.getByText('Not saved: storage was unavailable. Try again.').waitFor();
      }, '.prior-row:first-child');
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
