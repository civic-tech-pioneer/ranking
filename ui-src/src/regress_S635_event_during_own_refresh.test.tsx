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
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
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
  await flush();
  expect(root.querySelector('[data-ladder-subject="b"] .ladder-toggle')?.getAttribute('title')).toBe('Beta, edited by the other caller');
});

test('regress_S635_event_during_refused_own_refresh_runs_once_afterward', async () => {
  const frame = { title: 'Board', criterion: 'P', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let title = 'Beta';
  let hold = false;
  let release: (() => void) | undefined;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, args?: { pinned?: boolean }) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'b' ? title : 'Alpha', body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'b' ? title : 'Alpha', 'fused-milli': 500, 'tier-label': '', 'strength-milli': 1000, 'prior-milli': null, comparisons: 1, split: false, certainty: 'likely', 'low-milli': 100, 'high-milli': 900, places: [] })) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') { hold = true; return { ok: args?.pinned ? 'pin:1' : 'pin:2' }; }
    if (name === 'api.entry-inspections') {
      if (hold) { hold = false; await new Promise<void>(resolve => { release = resolve; }); return { err: 'not_granted' }; }
      return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  calls.mockClear();
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="a"] .pin-action')!.click(); await flush();
  expect(release).toBeDefined();
  title = 'Beta, edited while refresh failed';
  changed?.({ type: 'changed' }); changed?.({ type: 'changed' }); await flush();
  release!(); await flush();
  expect(root.querySelector('[data-ladder-subject="b"] .ladder-toggle')?.getAttribute('title')).toBe('Beta, edited while refresh failed');
  expect(calls.mock.calls.filter(([name]) => name === 'api.entry-inspections')).toHaveLength(2);
  expect(root.querySelector('.standings [role="status"]')?.textContent).toContain('Saved; the view could not refresh.');
});

test('regress_S635_event_during_refused_action_runs_once_afterward', async () => {
  const frame = { title: 'Board', criterion: 'P', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let title = 'Beta';
  let release: (() => void) | undefined;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'b' ? title : 'Alpha', body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'b' ? title : 'Alpha', 'fused-milli': 500, 'tier-label': '', 'strength-milli': 1000, 'prior-milli': null, comparisons: 1, split: false, certainty: 'likely', 'low-milli': 100, 'high-milli': 900, places: [] })) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') { await new Promise<void>(resolve => { release = resolve; }); return { err: 'storage_failed' }; }
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  calls.mockClear();
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="a"] .pin-action')!.click(); await flush();
  expect(release).toBeDefined();
  title = 'Beta, edited while save failed';
  changed?.({ type: 'changed' }); changed?.({ type: 'changed' }); await flush();
  release!(); await flush();
  expect(root.querySelector('[data-ladder-subject="b"] .ladder-toggle')?.getAttribute('title')).toBe('Beta, edited while save failed');
  expect(calls.mock.calls.filter(([name]) => name === 'api.entry-inspections')).toHaveLength(1);
  expect(root.querySelector('.standings [role="alert"]')?.textContent).toContain('Not saved: storage was unavailable. Try again.');
});

test('regress_S635_event_before_reply_survives_a_refused_own_refresh', async () => {
  const frame = { title: 'Board', criterion: 'P', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let title = 'Beta', failNextRead = false;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'b' ? title : 'Alpha', body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'b' ? title : 'Alpha', 'fused-milli': 500, 'tier-label': '', 'strength-milli': 1000, 'prior-milli': null, comparisons: 1, split: false, certainty: 'likely', 'low-milli': 100, 'high-milli': 900, places: [] })) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') { title = 'Beta, edited before reply'; failNextRead = true; changed?.({ type: 'changed' }); changed?.({ type: 'changed' }); return { ok: 'pin:1' }; }
    if (name === 'api.entry-inspections') {
      if (failNextRead) { failNextRead = false; return { err: 'not_granted' }; }
      return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  calls.mockClear();
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="a"] .pin-action')!.click(); await flush();
  expect(root.querySelector('[data-ladder-subject="b"] .ladder-toggle')?.getAttribute('title')).toBe('Beta, edited before reply');
  expect(calls.mock.calls.filter(([name]) => name === 'api.entry-inspections')).toHaveLength(2);
});
