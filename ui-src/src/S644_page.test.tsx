/** S644 page stability, scoped refresh and action-event races (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const frame = (title: string, archived = false) => ({ title, criterion: 'More useful', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived });
const entries = Array.from({ length: 40 }, (_, i) => ({ subject: `item:${i}`, title: i === 0 ? 'Alpha' : i === 1 ? 'Bravo' : `Item ${i}`, body: '', included: true }));
const standing = (entry: typeof entries[number]) => ({ subject: entry.subject, title: entry.title, 'fused-milli': 500,
  'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '',
  comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] });
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

async function mount() {
  let sibling = frame('Other');
  let siblingEntries = 1;
  let boardVersion = 1;
  let sidebarVersion = 1;
  let pinOwn = false;
  let pinOther = false;
  let extraPins: Record<string, unknown>[] = [];
  let grant = false;
  let held = false;
  let release: (() => void) | undefined;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, args: any) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame: frame('Board'), entries: 40 },
      ...(!sibling.archived ? [{ id: 'local/ranking#subject.ranking:2', space: 'default', creator: 'self', frame: sibling, entries: siblingEntries }] : [])] };
    if (name === 'api.view-version') return { ok: { mark: `${sidebarVersion}:${boardVersion}`, 'unreadable-kinds': grant ? [] : ['local/ranking#ranking.pin'] } };
    if (name === 'api.entries') return { ok: entries };
    if (name === 'api.standings') return { ok: entries.map(standing) };
    if (name === 'api.entry-inspections') return { ok: entries.map(entry => ({ entry: entry.subject, rows: entry.subject === 'item:0' ? [
      ...(pinOwn ? [{ id: 'pin:own', author: 'self', voice: 'self', subject: entry.subject, value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] : []),
      ...(pinOther ? [{ id: 'pin:other', author: 'other', voice: 'self', subject: entry.subject, value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 2 }] : []),
      ...extraPins] : [] })) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') {
      if (!grant) return { err: 'not_granted' };
      if (held) await new Promise<void>(resolve => { release = resolve; });
      pinOwn = args.pinned; boardVersion++;
      return { ok: 'pin:own' };
    }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  calls.mockClear();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  return { root, calls, event: () => changed?.({ type: 'changed' }), rename: () => { sibling = frame('Renamed'); sidebarVersion++; }, add: () => { siblingEntries++; sidebarVersion++; }, archive: () => { sibling = frame('Renamed', true); sidebarVersion++; }, grant: () => { grant = true; boardVersion++; }, otherPin: () => { pinOther = true; boardVersion++; },
    extraPin: (row: Record<string, unknown>) => { extraPins = [row]; boardVersion++; }, hold: () => { held = true; }, release: () => release?.() };
}

test('s644_2_ac1_f_app_k1_open_40_entries_in_at_most_16_calls', async () => {
  const app = await mount();
  expect(app.root.querySelectorAll('.standings [data-ladder-subject]')).toHaveLength(40);
  expect(app.calls.mock.calls.length).toBeLessThanOrEqual(16);
});

test('s644_2_ac2_f_api_1_sibling_title_entries_and_archive_refresh_sidebar_only', async () => {
  const app = await mount();
  for (const change of [app.rename, app.add, app.archive]) {
    app.calls.mockClear(); change(); app.event(); await flush();
    expect(app.calls.mock.calls.map(call => call[0])).not.toContain('api.standings');
    expect(app.calls.mock.calls.map(call => call[0])).toContain('api.list');
  }
  expect(app.root.querySelectorAll('.sidebar li')).toHaveLength(1);
  app.otherPin(); app.event(); await flush();
  expect(app.root.querySelector('[data-ladder-subject="item:0"] .pin-mark')?.classList.contains('pin-mark-hidden')).toBe(false);
  expect(app.root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:0"] .pin-action')?.getAttribute('aria-label')).toContain('pinned by someone else'); // F-PF-2
});

test('s644_1_ac2_f_pf_2_restored_grant_clears_old_refusal', async () => {
  const app = await mount();
  app.root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:0"] .pin-action')!.click(); await flush();
  expect(app.root.querySelector('[data-ladder-subject="item:0"] [role="alert"]')?.textContent).toContain('Not saved');
  app.grant(); app.event(); await flush();
  expect(app.root.querySelector('[data-ladder-subject="item:0"] [role="alert"]')).toBeNull();
});

test.each(['before', 'after', 'split'] as const)('s644_1_ac3_f_api_1_%s_multi_events_preserve_note_and_typed_number', async ordering => {
  const app = await mount(); app.grant(); app.event(); await flush(); app.hold();
  const number = app.root.querySelector<HTMLInputElement>('label:has(input[type="number"]) input')!;
  number.value = '7'; number.dispatchEvent(new Event('input', { bubbles: true }));
  app.root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:0"] .pin-action')!.click(); await flush();
  if (ordering !== 'after') { app.event(); app.event(); await flush(); }
  app.release(); await flush();
  if (ordering !== 'before') { app.event(); app.event(); await flush(); }
  expect(app.root.querySelector('[data-ladder-subject="item:0"] .notice')?.textContent).toContain('Counted.');
  expect(number.value).toBe('7'); // F-APP-K2: refresh never replaces the typed number.
});

test.each([
  ['agent author in self voice', 'agent:one', 'self', 'stated'],
  ['person draft', 'other', 'self', 'draft'],
  ['person in agent voice', 'other', 'agent:one', 'stated'],
] as const)('s644_1_ac2_f_pf_2_%s_does_not_mark_a_person_pin', async (_label, author, voice, state) => {
  const app = await mount();
  app.extraPin({ id: 'pin:extra', author, voice, subject: 'item:0', value: [105, 110], basis: 'opinion', state, source: 'test', seq: 3 });
  app.event(); await flush();
  const row = app.root.querySelector('[data-ladder-subject="item:0"]')!;
  expect(row.querySelector('.pin-mark')?.classList.contains('pin-mark-hidden')).toBe(true);
  expect(row.querySelector('.pin-action')?.getAttribute('aria-label')).toBe('Pin Alpha');
});

test('s644_1_ac2_f_pf_2_unpin_keeps_another_persons_mark', async () => {
  const app = await mount(); app.grant(); app.otherPin(); app.event(); await flush();
  const row = app.root.querySelector('[data-ladder-subject="item:0"]')!;
  const pin = row.querySelector<HTMLButtonElement>('.pin-action')!;
  pin.click(); await flush();
  expect(pin.textContent).toBe('Unpin');
  pin.click(); await flush();
  expect(pin.textContent).toBe('Pin');
  expect(row.querySelector('.pin-mark')?.classList.contains('pin-mark-hidden')).toBe(false);
  expect(pin.getAttribute('aria-label')).toContain('pinned by someone else');
});
