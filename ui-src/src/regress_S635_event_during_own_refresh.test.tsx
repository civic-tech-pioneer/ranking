/** S635 user-sim: another caller's change whose event arrives during this tab's own post-action refresh must still show (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { vi.restoreAllMocks(); dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

test('regress_S635_event_during_own_refresh_is_not_dropped', async () => {
  const frame = { title: 'Forty items', criterion: 'What next?', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let titles: Record<string, string> = { a: 'Alpha', b: 'Beta' };
  let pinned: string[] = [];
  let holdInspections = false;
  let release: (() => void) | undefined;
  let changed: ((event: { type: string }) => void) | undefined;
  const row = (subject: string) => ({ subject, title: titles[subject], 'fused-milli': 500, 'tier-label': '', 'strength-milli': 1000, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 1, split: false, certainty: 'likely', 'low-milli': 100, 'high-milli': 900, places: [] });
  const calls = vi.fn(async (name: string, args: any) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: titles[subject], body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(row) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pinned') return { ok: pinned };
    if (name === 'api.pin-as') { pinned = args.pinned ? [args.subject] : []; holdInspections = true; return { ok: 'pin:1' }; }
    if (name === 'api.entry-inspections') {
      if (holdInspections) { holdInspections = false; await new Promise<void>(resolve => { release = resolve; }); }
      return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.querySelector('[data-ladder-subject="b"] .ladder-toggle')?.getAttribute('title')).toBe('Beta');
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="a"] .pin-action')!.click(); await flush();
  expect(release).toBeDefined();
  titles = { ...titles, b: 'Beta, edited by the other caller' };
  changed?.({ type: 'changed' }); await flush();
  release!(); await flush();
  await new Promise(resolve => setTimeout(resolve, 1500)); await flush();
  expect(root.querySelector('[data-ladder-subject="b"] .ladder-toggle')?.getAttribute('title')).toBe('Beta, edited by the other caller');
});
