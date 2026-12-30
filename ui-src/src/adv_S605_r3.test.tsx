/** Round-3 pair-label regressions, owned by design/TECHNICAL.md section 10. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'c', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 };
const titles: Record<string, string> = { 'item:a': 'Alpha', 'item:b': 'Beta', 'item:c': 'Gamma' };
const entry = (subject: string) => ({ subject, title: titles[subject], body: '', included: true });
const standing = (subject: string) => ({ subject, title: titles[subject], 'fused-milli': 600, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 700, places: [] });
const enc = (s: string) => Array.from(new TextEncoder().encode(s));
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

const mount = async (row: { id: string; author: string; voice: string; subject: string; value: number[]; basis: string; state: string; source: string; seq: number }) => {
  const call = vi.fn(async (name: string, args: { target?: string }) => {
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: ['item:a', 'item:b', 'item:c'].map(entry) };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'item:a', rows: [] }, { entry: 'item:b', rows: [] }, { entry: 'item:c', rows: [] }] };
    if (name === 'api.standings') return { ok: ['item:c', 'item:b', 'item:a'].map(standing) };
    if (name === 'api.next-pairs') return { ok: [] };
    if (name === 'api.inspect') return { ok: args.target === 'item:a' || args.target === 'item:c' ? [row] : [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (['api.order', 'api.top', 'api.own', 'api.pending-drafts'].includes(name)) return { ok: [] };
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:c"] .ladder-toggle')!.click(); await flush();
  return root;
};

test('adv_S605_unfetched_pair_row_keeps_short_id_without_other_entry_title', async () => {
  const agent = { id: 'att:ag', author: 'agent:one', voice: 'agent:one', subject: 'pair:qqqqqqqqqqqq', value: enc('b'), basis: 'opinion', state: 'stated', source: 'role', seq: 3 };
  const root = await mount(agent);
  const detail = root.querySelector('[data-ladder-subject="item:c"] .ladder-detail')?.textContent ?? '';
  expect(detail).toContain('Agent');
  expect(detail).toContain('pair qqqqqqqqqqqq');
  expect(detail).not.toContain('Alpha');
});

test('regress_S605_earlier_session_own_pair_keeps_short_id_in_retract_label', async () => {
  const own = { id: 'att:own', author: 'self', voice: 'self', subject: 'pair:oldoldoldold', value: enc('a'), basis: 'opinion', state: 'stated', source: 'person', seq: 4 };
  const root = await mount(own);
  const link = root.querySelector<HTMLAnchorElement>('[data-ladder-subject="item:c"] .ladder-detail .retract-link');
  expect(link?.getAttribute('aria-label')).toBe('Retract your preference for pair oldoldoldold on Attitudes');
});
