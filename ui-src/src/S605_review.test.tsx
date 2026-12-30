/** Review regressions for design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'c', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 };
const entry = (subject: string) => ({ subject, title: subject === 'item:a' ? 'Alpha' : 'Beta', body: '', included: true });
const standing = (subject: string, certainty = 'likely') => ({ subject, title: entry(subject).title, 'fused-milli': 600, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false, certainty, 'low-milli': 400, 'high-milli': 700, places: [] });
const pinRow = { id: 'a:21', author: 'self', voice: 'self', subject: 'entry:b2', value: Array.from(new TextEncoder().encode('in')), basis: 'opinion', state: 'stated', source: 'agent-assisted:a:20', seq: 21 };
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

test('regress_S605_pin_mark_on_entry_subject_prior_none', async () => {
  const calls = vi.fn(async (name: string, args: { target?: string; lens?: { voices: string[] } }) => {
    const pf = args?.lens?.voices.includes('people-first');
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a'), entry('item:b')] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'item:a', rows: [] }, { entry: 'item:b', rows: typeof pinRow !== 'undefined' ? [pinRow] : [] }] };
    if (name === 'api.standings') return { ok: pf ? [standing('item:b', 'sure'), standing('item:a')] : [standing('item:a'), standing('item:b')] };
    if (['api.order', 'api.top', 'api.own', 'api.next-pairs', 'api.pending-drafts'].includes(name)) return { ok: [] };
    if (name === 'api.inspect') return { ok: args.target === 'self' || args.target === 'item:b' ? [pinRow] : [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin') return { ok: 'draft:pin' };
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(root.querySelector('[data-ladder-subject="item:b"] .pin-mark')?.textContent).toContain('Pinned');
  expect(root.querySelector('[data-ladder-subject="item:b"] .pin-action')?.textContent).toBe('Unpin');
});

test('s627_own_tier_retract_action_survives_agents_lens', async () => {
  const tier = { ...pinRow, id: 'att:t', subject: 'tier:a', value: Array.from(new TextEncoder().encode('A')) };
  const call = vi.fn(async (name: string, args: { target?: string; lens?: { voices: string[] } }) => {
    const agentsOnly = args?.lens?.voices.length === 1 && args.lens.voices[0] === 'agents';
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a')] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'item:a', rows: [tier] }] };
    if (name === 'api.standings') return { ok: [{ ...standing('item:a'), 'tier-label': 'A', places: [{ voice: 'self', place: 1, tier: 'A' }] }] };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.inspect') return { ok: agentsOnly ? [] : args.target === 'item:a' || args.target === 'self' ? [tier] : [] };
    if (['api.order', 'api.top', 'api.own', 'api.next-pairs', 'api.pending-drafts'].includes(name)) return { ok: [] };
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.querySelector('.tier-column .retract-action')).not.toBeNull();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'agents'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(root.querySelector('.tier-column .retract-action')).not.toBeNull();
});

test('regress_S605_queued_blind_pair_hides_other_authors_choice_in_ladder', async () => {
  const other = { ...pinRow, id: 'att:other', author: 'agent:one', voice: 'agent:one', subject: 'pair:queued', value: Array.from(new TextEncoder().encode('b')) };
  const queued = { id: 'pair:queued', a: 'item:a', b: 'item:b', need: 'compare', reason: 'top boundary', priority: 1 };
  const call = vi.fn(async (name: string, args: { target?: string }) => {
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a'), entry('item:b')] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'item:a', rows: [] }, { entry: 'item:b', rows: [] }] };
    if (name === 'api.standings') return { ok: [standing('item:a'), standing('item:b')] };
    if (name === 'api.next-pairs') return { ok: [queued] };
    if (name === 'api.inspect') return { ok: args.target === 'item:a' ? [other] : [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (['api.order', 'api.top', 'api.own', 'api.pending-drafts'].includes(name)) return { ok: [] };
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:a"] .ladder-toggle')!.click(); await flush();
  expect(root.querySelector('.ladder-detail')?.textContent).not.toContain('Beta');
  expect(root.querySelector('.ladder-detail')?.textContent).not.toContain('agent:one');
});

test('regress_S605_blind_pair_remains_available_after_five_review_questions', async () => {
  const reviews = Array.from({ length: 5 }, (_, i) => ({ id: `pair:review:${i}`, a: 'item:a', b: 'item:b', need: 'review', reason: 'relation', priority: 10000 }));
  const blind = { id: 'pair:blind', a: 'item:a', b: 'item:b', need: 'compare', reason: 'top boundary', priority: 1 };
  const call = vi.fn(async (name: string, args: { count?: number }) => {
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a'), entry('item:b')] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'item:a', rows: [] }, { entry: 'item:b', rows: [] }] };
    if (name === 'api.standings') return { ok: [standing('item:a'), standing('item:b')] };
    if (name === 'api.next-pairs') return { ok: args.count === 5 ? reviews : [...reviews, blind] };
    if (name === 'api.inspect' || ['api.order', 'api.top', 'api.own', 'api.pending-drafts'].includes(name)) return { ok: [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.querySelectorAll('.review-question')).toHaveLength(5);
  expect(root.querySelector('.compare .pair')?.textContent).toContain('Alpha');
  expect(call.mock.calls.filter(row => row[0] === 'api.next-pairs').map(row => row[1].count)).toContain(10);
});
