/** People-first page contract checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 };
const entry = (subject: string) => ({ subject, title: subject === 'item:a' ? 'Alpha' : 'Beta', body: '', included: true });
const standing = (subject: string, certainty = 'likely') => ({ subject, title: entry(subject).title, 'fused-milli': 600,
  'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '',
  comparisons: 2, split: false, certainty, 'low-milli': 400, 'high-milli': 700, places: [] });
const attitude = (subject: string, value: string) => ({ id: `att:${subject}`, author: 'self', voice: 'self', subject,
  value: Array.from(new TextEncoder().encode(value)), basis: 'opinion', state: 'stated', source: 'test', seq: 1 });
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; history.replaceState(null, '', '/'); });

async function mount() {
  let review = true;
  let reviewReason = 'pin';
  let pinned = false;
  let pinPending = false;
  let handler: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, args: { target?: string; lens?: { voices: string[] } }) => {
    const pf = args?.lens?.voices.includes('people-first');
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a'), entry('item:b')] };
    if (name === 'api.standings') return { ok: pf ? [standing('item:b', 'sure'), standing('item:a')] : [standing('item:a'), standing('item:b')] };
    if (name === 'api.order' || name === 'api.top' || name === 'api.own') return { ok: [] };
    if (name === 'api.next-pairs') return { ok: pf && review ? [{ id: 'pair:1', a: 'item:a', b: 'item:b', need: 'review', reason: reviewReason, priority: 10001 }] : [] };
    if (name === 'api.inspect') return { ok: (args.target === 'item:b' || args.target === 'self') && pinned ? [attitude('entry:b2', 'in')] : args.target === 'pair:1' && reviewReason === 'relation' ? [attitude('pair:1', 'b')] : [] };
    if (name === 'api.pending-drafts') return { ok: pinPending ? [{ ...attitude('entry:b2', 'in'), id: 'draft:pin', state: 'pending' }] : [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin') { pinPending = true; return { ok: 'draft:pin' }; }
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (fn: typeof handler) => { handler = fn; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  return { root, calls, setPinned: (value: boolean) => { pinned = value; }, setPinPending: (value: boolean) => { pinPending = value; }, setReview: (value: boolean) => { review = value; }, setReviewReason: (value: string) => { reviewReason = value; }, changed: async () => { handler?.({ type: 'changed' }); await flush(); } };
}

test('s605_1_ac1_f_pf_1_f_pf_3_people_first_orders_every_page_read', async () => {
  const { root, calls } = await mount();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  expect(Array.from(voices.options, option => option.value)).toContain('people-first'); // C-pf-lens
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  // F-PF-1, F-PF-3, F-SHW-K1: the ladder follows C3's people-first standings.
  expect(root.querySelector('.ladder [data-ladder-subject]')?.getAttribute('data-ladder-subject')).toBe('item:b');
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .ladder-toggle')!.click(); await flush();
  for (const name of ['api.order', 'api.top', 'api.standings', 'api.own', 'api.next-pairs', 'api.inspect']) {
    expect(calls.mock.calls.filter(call => call[0] === name).at(-1)?.[1]?.lens?.voices).toContain('people-first');
  }
  expect(root.querySelector('[data-ladder-subject="item:b"] .certainty-figure')?.textContent).toBe('sure'); // F-PF-3
});

test('s605_2_ac1_f_pf_2_pin_draft_mark_inspection_and_unpin', async () => {
  const { root, calls, setPinned, setPinPending, changed } = await mount();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .pin-action')!.click(); await flush();
  expect(root.querySelector('.notice')?.textContent).toContain('Pin draft saved');
  expect(calls.mock.calls.find(call => call[0] === 'api.pin')?.[1]).toMatchObject({ ranking: 'rank:1', subject: 'item:b', pinned: true, mode: 'draft' });
  setPinned(true); await changed();
  expect(root.querySelector('.notice')?.textContent).toContain('Pin draft saved');
  setPinPending(false); await changed();
  expect(root.querySelector('.notice')).toBeNull();
  expect(root.querySelector('[data-ladder-subject="item:b"] .pin-mark')?.textContent).toContain('Pinned');
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .ladder-toggle')!.click(); await flush();
  expect(root.querySelector('.ladder-detail')?.textContent).toContain('pin');
  expect(root.querySelector('.ladder-detail')?.textContent).toContain('stated');
  expect(root.querySelector('.ladder-detail .kit-voice')?.textContent).toContain('you');
  expect(root.querySelector('.ladder-detail .retract-link')?.getAttribute('href')).toContain('ranking.pin'); // F-APP-K4
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .pin-action')!.click(); await flush();
  expect(calls.mock.calls.filter(call => call[0] === 'api.pin').at(-1)?.[1]).toMatchObject({ pinned: false, mode: 'draft' });
});

test('s605_2_ac3_f_pf_4_review_question_clears_and_stays_out_of_blind_pair', async () => {
  const { root, setReview, setPinned, changed } = await mount();
  setPinned(true);
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  // F-PF-4, F-WRK-3: self sees the pin question, while the blind pair card does not show it.
  expect(root.querySelector('.review-question')?.textContent).toContain('pin');
  expect(root.querySelector('.review-question .retract-link')?.getAttribute('href')).toContain('ranking.pin');
  expect(root.querySelector('.compare .pair')).toBeNull();
  setReview(false); await changed();
  expect(root.querySelector('.review-question')).toBeNull();
});

test('s605_2_ac3_f_pf_4_relation_review_names_statement_and_retract_target', async () => {
  const { root, setReviewReason, changed } = await mount();
  setReviewReason('relation'); await changed();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(root.querySelector('.review-question')?.textContent).toContain('Beta over Alpha');
  expect(root.querySelector('.review-question .retract-link')?.getAttribute('href')).toContain('ranking.prefer');
});
