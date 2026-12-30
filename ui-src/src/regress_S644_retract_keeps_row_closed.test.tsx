/** S644 red: Retract inside a pin notice does not open its row (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const frame = { title: 'Board', criterion: 'More useful', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const entries = ['a', 'b', 'c'].map(subject => ({ subject, title: subject.toUpperCase(), body: '', included: true }));
const standing = (entry: typeof entries[number]) => ({ subject: entry.subject, title: entry.title, 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] });
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

test('regress_S644_retract_in_pin_notice_keeps_row_closed', async () => {
  let pinned = false; let version = 1;
  const call = async (name: string, args: any) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: entries };
    if (name === 'api.standings') return { ok: entries.map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') { pinned = args.pinned; version++; return { ok: 'pin:1' }; }
    if (name === 'api.retract-as') { pinned = false; version++; return { ok: null }; }
    if (name === 'api.entry-inspections') return { ok: entries.map(entry => ({ entry: entry.subject, rows: pinned && entry.subject === 'b' ? [{ id: 'pin:1', author: 'self', voice: 'self', subject: 'b', value: [105, 110], basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 }] : [] })) };
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const row = () => root.querySelector('[data-ladder-subject="b"]')!;
  row().querySelector<HTMLButtonElement>('.pin-action')!.click(); await flush();
  await new Promise(resolve => setTimeout(resolve, 1100)); await flush(); // S634: Retract takes presses one second after settling.
  const retract = row().querySelector<HTMLButtonElement>('.notice button')!;
  expect(retract.textContent).toBe('Retract');
  retract.click(); await flush();
  expect(row().querySelector('.ladder-detail')).toBeNull();
  expect(row().querySelector('.ladder-toggle')?.getAttribute('aria-expanded')).toBe('false');
});
