/** S644 red: someone else's change to a row's figures is not hidden behind a standing pin notice (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const frame = { title: 'Board', criterion: 'More useful', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const entries = ['a', 'b', 'c'].map(subject => ({ subject, title: subject.toUpperCase(), body: '', included: true }));
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

test('regress_S644_others_comparison_on_pinned_row_is_shown', async () => {
  let pinned = false; let version = 1; let comparisons = 0; let changed: ((event: { type: string }) => void) | undefined;
  const standing = (entry: typeof entries[number]) => ({ subject: entry.subject, title: entry.title, 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: entry.subject === 'b' ? comparisons : 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] });
  const call = async (name: string, args: any) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: entries };
    if (name === 'api.standings') return { ok: entries.map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') { pinned = args.pinned; version++; return { ok: 'pin:1' }; }
    if (name === 'api.entry-inspections') return { ok: entries.map(entry => ({ entry: entry.subject, rows: pinned && entry.subject === 'b' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: 'b', value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const row = () => root.querySelector('[data-ladder-subject="b"]')!;
  row().querySelector<HTMLButtonElement>('.pin-action')!.click(); await flush();
  expect(row().querySelector('.notice')?.textContent).toContain('Counted.');
  // Another person compares B; the page refreshes and B's figures change.
  comparisons = 1; version++; changed?.({ type: 'changed' }); await flush();
  expect(row().querySelector('.comparisons-figure')?.textContent).toContain('1 comparison');
  // styles.css hides `.standing-metrics.has-feedback .figures` (visibility:hidden, also from screen readers).
  expect(row().querySelector('.standing-metrics')?.classList.contains('has-feedback')).toBe(false);
});
