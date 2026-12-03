/** S301 r2: an open ladder row stays inside a 375 px phone (design/TECHNICAL.md section 6). */
const { chromium } = require('playwright');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const UI = join(__dirname, '..', '..', 'ui');
const frame = { title: 'Films', criterion: 'Better made?', open: true, 'top-k': 5, 'comparer-profiles': [],
  'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const standing = { subject: 'a', title: 'Roma', 'fused-milli': 682, 'tier-label': 'B', 'strength-milli': 2144,
  'prior-milli': null, comparisons: 2, split: false, certainty: 'likely', 'low-milli': 73, 'high-milli': 983,
  places: [{ voice: 'self', place: 1, tier: '' }] };
const pref = n => ({ id: `preference:${n}`, author: 'self', voice: 'self', subject: `pair:${n}`,
  value: [65], basis: 'opinion', state: 'current', source: 'agent-assisted:a:51', seq: n });
const responses = {
  'api.list': [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 1 }],
  'api.entries': [{ subject: 'a', title: 'Roma', body: 'Cuaron, 2018: a household in Mexico City.\nhttps://example.org/roma', included: true }],
  'api.order': [], 'api.top': [], 'api.own': [], 'api.next-pairs': [], 'api.pending-drafts': [],
  'api.standings': [standing], 'api.chosen-prior': 'none', 'api.inspect': [pref(50), pref(84)],
};
const bridge = `window.watane={call:async(n)=>({ok:(${JSON.stringify(responses)})[n]??null}),on:()=>{}};`;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 }, colorScheme: 'dark' });
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/watane.js') return route.fulfill({ body: bridge, contentType: 'text/javascript' });
      const file = join(UI, path === '/' ? 'index.html' : path);
      return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: '' });
    });
    await page.goto('http://ranking.test/');
    await page.getByRole('button', { name: /Films/ }).first().click();
    const row = page.locator('ol.ladder > li').first();
    await row.focus(); await page.keyboard.press('Enter');
    await page.locator('.ladder-detail table tbody tr').first().waitFor();
    const fit = await row.evaluate(li => ({ viewport: innerWidth, page: document.documentElement.scrollWidth,
      row: Math.round(li.getBoundingClientRect().right), detail: Math.round(li.querySelector('.ladder-detail').getBoundingClientRect().right),
      body: li.querySelector('.ladder-detail p').textContent, link: li.querySelector('.ladder-detail a').textContent,
      tableScroll: li.querySelector('.ladder-detail .kit-table-scroll').scrollWidth, tableClient: li.querySelector('.ladder-detail .kit-table-scroll').clientWidth,
      subjectWidth: Math.round(li.querySelector('.ladder-detail th').getBoundingClientRect().width) }));
    assert.ok(fit.page <= fit.viewport, JSON.stringify(fit));
    assert.ok(fit.detail <= fit.row, JSON.stringify(fit));
    assert.match(fit.body, /Cuaron/);
    assert.match(fit.link, /example.org/);
    assert.ok(fit.tableScroll > fit.tableClient && fit.subjectWidth >= 70, JSON.stringify(fit));
    console.log('regress_S301_open_row_fits_phone passed', JSON.stringify(fit));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
