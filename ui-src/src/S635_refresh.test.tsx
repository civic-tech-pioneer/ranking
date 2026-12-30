/** S635 bounded entry reads at 40 entries, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

async function actionCalls(size: number, retractOther = false, changeEvents = false) {
  const ids = Array.from({ length: size }, (_, i) => `entry:${i}`);
  const frame = { title: 'Forty items', criterion: 'Priority', open: true, 'top-k': 5,
    'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, _args?: unknown) => {
    if (name === 'api.tier-as' && changeEvents) { changed?.({ type: 'changed' }); changed?.({ type: 'changed' }); }
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: size }] };
    if (name === 'api.view-version') return { ok: { mark: '1', 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.entry-inspections') return { ok: ids.map(entry => ({ entry, rows: retractOther && entry === 'entry:1' ? [{ id: 'tier:other', author: 'self', voice: 'self', subject: entry, value: [83], basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] : [] })) };
    if (name === 'api.standings') return { ok: ids.map(subject => ({ subject, title: subject,
      'fused-milli': null, 'tier-label': '', 'strength-milli': null, 'prior-milli': null,
      'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '',
      'low-milli': 0, 'high-milli': 0, places: [] })) };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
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
  expect(forty.length).toBeLessThanOrEqual(16); // S643-3 AC1 / F-API-1: one 40-entry action reads once.
  expect(forty.filter(name => name === 'api.entry-inspections')).toHaveLength(1);
  expect(forty.filter(name => name === 'api.inspect')).toHaveLength(1); // the self inspection, never one per entry
});

test('s635_3_ac4_f_api_1_other_row_retracts_while_counted_notice_is_locked', async () => {
  const calls = await actionCalls(2, true);
  expect(calls).toContain('api.retract-as');
});

test('s635_r1_own_change_events_and_action_share_one_grouped_refresh', async () => {
  const names = await actionCalls(40, false, true);
  expect(names.length).toBeLessThanOrEqual(16); // S643-3 AC1 / F-API-1
  expect(names.filter(name => name === 'api.entry-inspections')).toHaveLength(1);
});

test.each(['too_many_page_calls', 'state_unavailable', 'not_granted'])('s635_3_refused_entry_inspections_%s_makes_no_per_entry_inspect', async code => {
  const ids = Array.from({ length: 40 }, (_, i) => `entry:${i}`);
  const frame = { title: 'Forty', criterion: 'P', open: true, 'top-k': 5, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const calls = vi.fn(async (name: string, _args?: unknown) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 40 }] };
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

test('s635_r1_partial_group_and_failed_group_keep_existing_item_rows_without_entry_reads', async () => {
  const frame = { title: 'Board', criterion: 'P', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const pin = { id: 'pin:1', author: 'self', voice: 'self', subject: 'a', value: Array.from(new TextEncoder().encode('in')), basis: 'opinion', state: 'stated', source: 'test', seq: 1 };
  let version = 0;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, _args?: unknown) => {
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: version ? 3 : 2 }] };
    if (name === 'api.entries') return { ok: (version ? ['a', 'b', 'c'] : ['a', 'b']).map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: (version ? ['a', 'b', 'c'] : ['a', 'b']).map(subject => ({ subject, title: subject, 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] })) };
    if (name === 'api.entry-inspections') return version === 2 ? { err: 'not_granted' } : { ok: version ? [{ entry: 'b', rows: [] }, { entry: 'removed', rows: [] }] : [{ entry: 'a', rows: [pin] }, { entry: 'b', rows: [] }] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.querySelector('[data-ladder-subject="a"] .pin-action')?.textContent).toBe('Unpin');
  version = 1; changed?.({ type: 'changed' }); await flush();
  expect(root.querySelector('[data-ladder-subject="a"] .pin-action')?.textContent).toBe('Unpin');
  expect(root.querySelectorAll('.standings li')).toHaveLength(3);
  version = 2; changed?.({ type: 'changed' }); await flush();
  expect(root.querySelector('[data-ladder-subject="a"] .pin-action')?.textContent).toBe('Unpin');
  expect(root.querySelectorAll('[role="alert"]')).toHaveLength(1);
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('The view could not refresh.');
  expect(calls.mock.calls.filter(([name, args]) => name === 'api.inspect' && (args as { target: string })?.target === 'a')).toHaveLength(0);
});
