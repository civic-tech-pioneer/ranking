/** S635 bounded entry reads at 40 entries, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

async function actionCalls(size: number, retractOther = false) {
  const ids = Array.from({ length: size }, (_, i) => `entry:${i}`);
  const frame = { title: 'Forty items', criterion: 'Priority', open: true, 'top-k': 5,
    'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: size }] };
    if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: retractOther && entry === 'entry:1' ? [{ id: 'tier:other', author: 'self', voice: 'self', subject: entry, value: [83], basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] : [] })) };
    if (name === 'api.standings') return { ok: ids.map(subject => ({ subject, title: subject,
      'fused-milli': null, 'tier-label': '', 'strength-milli': null, 'prior-milli': null,
      'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '',
      'low-milli': 0, 'high-milli': 0, places: [] })) };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  calls.mockClear();
  root.querySelector<HTMLButtonElement>('.tier-board button')!.click(); await flush();
  if (retractOther) {
    expect(root.querySelector('.tier-board .notice')?.textContent).toContain('Counted.');
    root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Retract your tier for entry:1"]')!.click();
    await flush();
  }
  const names = calls.mock.calls.map(call => call[0]);
  dispose(); dispose = undefined; root.remove();
  return names;
}

test('s635_3_ac1_f_api_1_page_calls_per_action_do_not_grow_from_10_to_40_entries', async () => {
  const ten = await actionCalls(10);
  const forty = await actionCalls(40);
  expect(forty).toHaveLength(ten.length);
  expect(forty.length).toBeLessThan(30);
  expect(forty.filter(name => name === 'api.entry-inspections')).toHaveLength(1);
  expect(forty.filter(name => name === 'api.inspect')).toHaveLength(1); // the self inspection, never one per entry
});

test('s635_3_ac4_f_api_1_other_row_retracts_while_counted_notice_is_locked', async () => {
  const calls = await actionCalls(2, true);
  expect(calls).toContain('api.retract-as');
});

test.each(['too_many_page_calls', 'state_unavailable', 'not_granted'])('s635_3_refused_entry_inspections_%s_makes_no_per_entry_inspect', async code => {
  const ids = Array.from({ length: 40 }, (_, i) => `entry:${i}`);
  const frame = { title: 'Forty', criterion: 'P', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 40 }] };
    if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.entry-inspections') return { err: code };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(calls.mock.calls.filter(([n, a]) => n === 'api.inspect' && (a as { target: string }).target.startsWith('entry:'))).toHaveLength(0);
});
