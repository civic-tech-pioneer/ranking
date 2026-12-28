"""Capture S644's changed page parts at 375 and 1280 px with a deterministic page fixture."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import atexit
from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
class PageHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(HERE.parents[1] / 'ui'), **kwargs)

    def log_message(self, *_args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), PageHandler)
Thread(target=server.serve_forever, daemon=True).start()
atexit.register(server.shutdown)
MOCK = r"""
(() => {
  const mode = new URLSearchParams(location.search).get('mode') || 'comparison';
  const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 2,
    'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let version = 1, stored = false, pin = mode === 'unpin';
  const bytes = value => Array.from(new TextEncoder().encode(value));
  const standing = (subject, index) => ({ subject, title: index ? 'Beta' : 'Alpha',
    'fused-milli': 600 - index * 100, 'tier-label': '', 'strength-milli': 500,
    'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2,
    split: false, certainty: index ? 'likely' : 'sure', 'low-milli': 400,
    'high-milli': 800, places: [] });
  const rows = ['a', 'b'].map(standing);
  window.watane = { on: () => {}, call: async (name, args) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.entries') return { ok: ['a', 'b'].map((subject, index) => ({ subject, title: index ? 'Beta' : 'Alpha', body: '', included: true })) };
    if (name === 'api.order-version') return { ok: version };
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': mode === 'grant' ? ['local/ranking#ranking.tier'] : [] } };
    if (name === 'api.standings' || name === 'api.top') return { ok: rows };
    if (name === 'api.chosen-prior') return { ok: mode === 'grant' || mode === 'tier' ? 'tiers' : mode === 'prior' ? 'stated' : 'none' };
    if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
    if (name === 'api.entry-inspections') return stored && ['tier', 'prior'].includes(mode) ? { err: 'storage_failed' } : { ok: ['a', 'b'].map(entry => ({ entry, rows: mode === 'other-pin' && entry === 'b' ? [{ id: 'pin:other', author: 'key:another-person', voice: 'self', subject: entry, value: bytes('in'), basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] : pin && entry === 'a' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: entry, value: bytes('in'), basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] : [] })) };
    if (name === 'api.choose-prior') return { err: 'not_granted' };
    if (name === 'api.pin-as' && mode === 'pin-access') return { err: 'not_granted' };
    if (name === 'api.pin-as' && ['counted-pin', 'unpin'].includes(mode)) { pin = args.pinned; version++; return { ok: 'pin:1' }; }
    if (name === 'api.prefer-as' || name === 'api.pin-as') {
      if (mode === 'pending') return new Promise(() => {});
      return { err: 'storage_failed' };
    }
    if (name === 'api.tier-as' || name === 'api.prior-as') { stored = true; version++; return { ok: 'statement:1' }; }
    return { ok: [] };
  }};
})();
"""


with sync_playwright() as pw:
    browser_path = Path('/usr/bin/chromium')
    browser = pw.chromium.launch(executable_path=str(browser_path) if browser_path.exists() else None, args=['--no-sandbox'])
    try:
        for width in (375, 1280):
            for mode in ('comparison', 'pin', 'pin-access', 'pending', 'counted-pin', 'unpin', 'tier', 'prior', 'grant', 'other-pin'):
                page = browser.new_page(viewport={'width': width, 'height': 900}, device_scale_factor=1)
                page.route('**/watane.js', lambda route: route.fulfill(status=200, content_type='application/javascript', body=''))
                page.add_init_script(MOCK)
                page.goto(f'http://127.0.0.1:{server.server_port}/?mode={mode}')
                page.locator('.sidebar button').first.click()
                page.locator('.standings [data-ladder-subject="a"]').wait_for()
                if mode == 'comparison':
                    page.locator('.compare .pair button').first.click()
                    target = page.locator('.compare')
                    target.locator('[role="alert"]').wait_for()
                elif mode == 'other-pin':
                    target = page.locator('.standings [data-ladder-subject="b"]')
                    target.locator('.pin-mark:not(.pin-mark-hidden)').wait_for()
                elif mode in ('pin', 'pin-access', 'pending', 'counted-pin', 'unpin'):
                    target = page.locator('.standings [data-ladder-subject="a"]')
                    target.locator('.pin-action').click()
                    target.locator('[role="alert"]' if mode in ('pin', 'pin-access') else '.pin-action[aria-disabled="true"]' if mode == 'pending' else '[role="status"]').wait_for()
                elif mode == 'tier':
                    target = page.locator('.tier-chip[data-subject="a"]')
                    target.locator('button[aria-label="Place Alpha in tier S"]').click()
                    target.locator('[role="status"]').wait_for()
                elif mode == 'prior':
                    target = page.locator('.prior-row[data-subject="a"]')
                    target.locator('input[type="number"]').fill('731')
                    target.locator('input:not([type="number"])').fill('From field notes')
                    target.get_by_role('button', name='Save prior').click()
                    target.locator('[role="status"]').wait_for()
                else:
                    target = page.locator('section.card').filter(has=page.locator('.eyebrow', has_text='Frame'))
                    target.locator('select[aria-label="Prior"]').select_option('tiers')
                    target.locator('[role="alert"]').wait_for()
                if mode != "pending":
                    page.wait_for_timeout(80)
                page.screenshot(path=str(HERE / f'S644-{mode}-{width}.png'))
                if mode == 'comparison':
                    page.locator('.sidebar').screenshot(path=str(HERE / f'S644-sidebar-{width}.png'))
                page.close()
    finally:
        browser.close()
