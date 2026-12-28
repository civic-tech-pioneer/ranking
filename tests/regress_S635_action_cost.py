"""Slow 40-entry action cost on the real served host (TECHNICAL section 6)."""
import json
import os
from pathlib import Path
import tempfile
from time import perf_counter
from playwright.sync_api import sync_playwright

import role_e2e as r
from regress_S559_import_scales import FRAME, open_space


def measure(preview, ranking, space, tabs):
    url = next(page['url'] for page in preview['pages'] if page['url'].split('//')[1].split('.')[0] == 'ranking')
    with sync_playwright() as pw:
        browser_path = os.environ.get('CHROMIUM_BIN') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)
        browser = pw.chromium.launch(**({'executable_path': browser_path} if browser_path else {}))
        try:
            pages = []
            for _ in range(tabs):
                page = browser.new_page(viewport={'width': 1280, 'height': 900})
                page.goto(url + '?space=' + space)
                page.locator('.sidebar button').first.click()
                page.locator('.standings .pin-action').first.wait_for()
                page.evaluate("""() => {
                  window.__rankingCalls = [];
                  const real = window.watane;
                  window.watane = { ...real, call: (...args) => {
                    window.__rankingCalls.push(args[0]); return real.call(...args);
                  }};
                }""")
                pages.append(page)
            started = perf_counter()
            pages[0].locator('.standings .pin-action').first.click()
            pages[0].locator('.standings .notice').first.wait_for()
            for page in pages:
                page.locator('.standings .pin-action').first.filter(has_text='Unpin').wait_for(timeout=2000)
            elapsed = perf_counter() - started
            counts = [len(page.evaluate('window.__rankingCalls')) for page in pages]
            print(f'S635 real host {tabs} tab(s): {counts} page calls; {elapsed:.3f}s to settle', flush=True)
            assert 1 < counts[0] <= 16, counts  # S643-3 AC1 / F-API-1: the acting tab reads once at 40 entries.
            assert all(1 < count <= 30 for count in counts[1:]), counts  # Other tabs receive the change.
            assert elapsed <= 1.5, elapsed  # F-API-1; CI runner limit
            for page in pages:
                page.close()
        finally:
            browser.close()


def main():
    with tempfile.TemporaryDirectory(prefix='s635-action-cost-') as directory:
        tmp = Path(directory)
        preview = None
        r.clone_at(r.ATTITUDES_REPO, r.ATTITUDES_COMMIT, tmp / 'source-attitudes')
        r.clone_at(r.MOCK_REPO, r.MOCK_COMMIT, tmp / 'source-agent')
        r.copy_mod(Path(os.environ.get('RANKING_SOURCE', r.ROOT)), tmp / 'ranking')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'ranking')).splitlines()[-1])['result']
            space = f's635-action-cost-{os.getpid()}'
            ranking = open_space(preview, space)
            for item in range(40):
                r.page(preview, 'ranking', 'api.create-entry', {'ranking': ranking,
                    'title': f'Item {item:02d}', 'body': '', 'link': ''})
            measure(preview, ranking, space, 1)
            subject = r.page(preview, 'ranking', 'api.entries', {'ranking': ranking})[0]['subject']
            lens = {'voices': ['both'], 'basis': 'both', 'weights': []}
            grouped = r.page(preview, 'ranking', 'api.entry-inspections', {'ranking': ranking, 'lens': lens})
            pin_rows = next(group['rows'] for group in grouped if group['entry'] == subject)
            inspected = r.page(preview, 'ranking', 'api.inspect', {'ranking': ranking, 'target': subject, 'lens': lens})
            assert pin_rows and {row['id'] for row in pin_rows} <= {row['id'] for row in inspected}  # F-API-1
            r.page(preview, 'ranking', 'api.pin-as', {'ranking': ranking, 'subject': subject, 'pinned': False, 'voice': 'self'})
            measure(preview, ranking, space, 2)
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'ranking'))


if __name__ == '__main__':
    main()
