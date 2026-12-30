/** Pin-review pair privacy regression, owned by design/TECHNICAL.md section 10. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
const frame = { title: 'What next?', criterion: 'c', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 };
const entry = (subject: string) => ({ subject, title: subject === 'item:a' ? 'Alpha' : 'Beta', body: '', included: true });
const standing = (subject: string) => ({ subject, title: entry(subject).title, 'fused-milli': 600, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty: 'likely', 'low-milli': 400, 'high-milli': 700, places: [] });
const enc = (s: string) => Array.from(new TextEncoder().encode(s));
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });
const mount = async (pairs: unknown[], agentRows: unknown[]) => {
  const call = vi.fn(async (name: string, args: { target?: string }) => {
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a'), entry('item:b')] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'item:a', rows: [] }, { entry: 'item:b', rows: [] }, { entry: 'item:c', rows: [] }] };
    if (name === 'api.standings') return { ok: [standing('item:a'), standing('item:b')] };
    if (name === 'api.next-pairs') return { ok: pairs };
    if (name === 'api.inspect') return { ok: args.target === 'item:a' ? agentRows : [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (['api.order', 'api.top', 'api.own', 'api.pending-drafts'].includes(name)) return { ok: [] };
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:a"] .ladder-toggle')!.click(); await flush();
  return root;
};
test('adv_S605_pin_review_pair_shows_agent_choice_unanswered', async () => {
  const review = { id: 'pair:p', a: 'item:a', b: 'item:b', need: 'review', reason: 'pin', priority: 10001 };
  const agent = { id: 'att:ag', author: 'agent:one', voice: 'agent:one', subject: 'pair:p', value: enc('b'), basis: 'opinion', state: 'stated', source: 'role', seq: 3 };
  const root = await mount([review], [agent]);
  expect(root.querySelector('.ladder-detail')?.textContent ?? '').not.toContain('Agent voice');
});
