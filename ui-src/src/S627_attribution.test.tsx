/** S627 attribution display and failure checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const rows = (count: number) => Array.from({ length: count }, (_, n) => ({ id: `att:${n}`, author: 'self', voice: 'self',
  subject: 'entry:a', value: [83], basis: 'opinion', state: 'stated', source: 'cited report', seq: n + 1 }));
const flush = async () => { for (let n = 0; n < 8; n++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

async function mount(count: number, fail: boolean, agent = false, omit = false) {
  const calls: { name: string; args: any }[] = [];
  let visible = true;
  let attributionFails = fail;
  const rankings = [{ id: 'local/ranking#subject.ranking:1', space: 'demo', creator: 'self', frame, entries: 0 }];
  let changed: ((event: { type: string }) => void) | undefined;
  Object.defineProperty(window, 'watane', { configurable: true, value: { on: vi.fn((handler: typeof changed) => { changed = handler; }), call: vi.fn(async (name: string, args: any) => {
    calls.push({ name, args });
    if (name === 'api.list') return { ok: rankings };
    if (name === 'api.open-ranking') { rankings.push({ id: 'local/ranking#subject.ranking:2', space: 'demo', creator: 'self', frame, entries: 0 }); return { ok: 'local/ranking#subject.ranking:2' }; }
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.inspect') return { ok: args.target === 'self' && visible ? rows(count).map(row => agent ? { ...row, voice: 'agent:local/ranking/for:local/triage' } : row) : [] };
    if (name === 'api.attributions') return attributionFails ? { err: 'storage_failed' } : { ok: omit ? [] : args.ids.map((id: string) => ({ id, 'stated-by': 'local/ranking', 'named-mod': 'local/triage' })) };
    return { ok: [] };
  }) } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  return { root, calls, setVisible: (next: boolean) => { visible = next; }, setFail: (next: boolean) => { attributionFails = next; }, changed: () => changed?.({ type: 'changed' }) };
}

test('s627_r1_page_chunks_attribution_ids_at_1024', async () => {
  const { calls } = await mount(1025, false);
  const batches = calls.filter(call => call.name === 'api.attributions').map(call => call.args.ids as string[]);
  expect(batches.map(batch => batch.length)).toEqual([1024, 1]);
});

test.each([false, true])('s627_r1_attribution_failure_%s_keeps_cited_source_and_rows', async fail => {
  const { root } = await mount(1, fail);
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Your preferences')!.click(); await flush();
  const card = Array.from(root.querySelectorAll('section.card')).find(section => section.querySelector('h2')?.textContent === 'Inspection')!;
  expect(card.textContent).toContain('cited report');
  expect(card.querySelectorAll('tbody tr')).toHaveLength(1);
  expect(card.textContent).toContain(fail ? 'cited report' : 'You, through local/triage');
  if (!fail) expect(card.textContent).toContain('stated by local/ranking');
});

test('s627_r1_agent_attribution_label_is_exact_and_preserves_citation', async () => {
  const { root } = await mount(1, false, true);
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Your preferences')!.click(); await flush();
  const card = Array.from(root.querySelectorAll('section.card')).find(section => section.querySelector('h2')?.textContent === 'Inspection')!;
  expect(card.textContent).toContain('local/triage, agent');
  expect(card.textContent).toContain('cited report');
  expect(card.querySelector('.retract-link')).toBeNull();
});

test('s627_r2_refresh_keeps_fetched_attributions', async () => {
  const { calls, changed } = await mount(1, false);
  const before = calls.filter(call => call.name === 'api.attributions').length;
  expect(before).toBe(1);
  changed(); await flush();
  expect(calls.filter(call => call.name === 'api.attributions')).toHaveLength(before);
});

test('s634_1_ac4_f_api_1_refresh_does_not_repeat_omitted_attribution_ids', async () => {
  const { calls, changed } = await mount(1, false, false, true);
  expect(calls.filter(call => call.name === 'api.attributions')).toHaveLength(1);
  changed(); await flush();
  expect(calls.filter(call => call.name === 'api.attributions')).toHaveLength(1);
});

test('s634_1_ac4_f_api_1_new_ranking_clears_omitted_attribution_cache', async () => {
  const { root, calls } = await mount(1, false, false, true);
  expect(calls.filter(call => call.name === 'api.attributions')).toHaveLength(1);
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent === 'Open ranking')!.click(); await flush();
  expect(calls.filter(call => call.name === 'api.attributions')).toHaveLength(2);
});

test('s627_r2_refresh_retries_open_inspection_rows_after_attribution_failure', async () => {
  const { root, calls, setVisible, setFail, changed } = await mount(1, true);
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Your preferences')!.click(); await flush();
  const before = calls.filter(call => call.name === 'api.attributions').length;
  setVisible(false);
  setFail(false);
  changed(); await flush();
  const retried = calls.filter(call => call.name === 'api.attributions').slice(before);
  expect(retried.some(call => call.args.ids.includes('att:0'))).toBe(true);
});
