/** Validator probe: a pin notice upgraded to Counted. by a later refresh also ends (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const settle = async () => { for (let i = 0; i < 20; i++) { await Promise.resolve(); await vi.advanceTimersByTimeAsync(0); } };
const frame = { title: 'Board', criterion: 'More useful', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const entries = ['a', 'b', 'c'].map(subject => ({ subject, title: subject.toUpperCase(), body: '', included: true }));
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; vi.useRealTimers(); });

test('S644_validator_recovered_pin_notice_ends_after_four_seconds', async () => {
  vi.useFakeTimers();
  let pinned = false; let version = 1; let failNext = false; let changed: ((event: { type: string }) => void) | undefined;
  const standing = (entry: typeof entries[number]) => ({ subject: entry.subject, title: entry.title, 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] });
  const call = async (name: string, args: any) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: entries };
    if (name === 'api.standings') return { ok: entries.map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') { pinned = args.pinned; version++; failNext = true; return { ok: 'pin:1' }; }
    if (name === 'api.entry-inspections') {
      if (failNext) { failNext = false; return { err: 'storage_failed' }; }
      return { ok: entries.map(entry => ({ entry: entry.subject, rows: pinned && entry.subject === 'b' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: 'b', value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
    }
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await settle();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await settle();
  const row = () => root.querySelector('[data-ladder-subject="b"]')!;
  row().querySelector<HTMLButtonElement>('.pin-action')!.click(); await settle();
  expect(row().querySelector('.notice')?.textContent).toContain('could not refresh');
  version++; changed?.({ type: 'changed' }); await settle();
  expect(row().querySelector('.notice')?.textContent).toContain('Counted.');
  await vi.advanceTimersByTimeAsync(4500); await settle();
  expect(row().querySelector('.standing-metrics')?.classList.contains('has-feedback')).toBe(false);
});
