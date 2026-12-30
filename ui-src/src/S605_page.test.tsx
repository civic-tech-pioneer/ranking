/** People-first page contract checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 };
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
  let peopleFirstGranted = true;
  let reviewInspectReject = false;
  let delayNextStanding = false;
  let releaseStanding: (() => void) | undefined;
  let handler: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, args: { target?: string; lens?: { voices: string[] } }) => {
    const pf = args?.lens?.voices.includes('people-first');
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a'), entry('item:b')] };
    if (name === 'api.standings') {
      if (delayNextStanding && !pf) { delayNextStanding = false; await new Promise<void>(resolve => { releaseStanding = resolve; }); }
      return pf && !peopleFirstGranted ? { err: 'not_granted' } : { ok: pf ? [standing('item:b', 'sure'), standing('item:a')] : [standing('item:a'), standing('item:b')] };
    }
    if (name === 'api.order' || name === 'api.top' || name === 'api.own') return { ok: [] };
    if (name === 'api.next-pairs') return { ok: pf && review ? [{ id: 'pair:1', a: 'item:a', b: 'item:b', need: 'review', reason: reviewReason, priority: 10001 }] : [] };
    if (name === 'api.entry-inspections') return { ok: [
      { entry: 'item:a', rows: [] },
      { entry: 'item:b', rows: pinned ? [attitude('entry:b2', 'in')] : [] },
    ] };
    if (name === 'api.inspect') return args.target === 'pair:1' && reviewInspectReject ? { err: 'storage_failed' } : { ok: (args.target === 'item:b' || args.target === 'self') && pinned ? [attitude('entry:b2', 'in')] : args.target === 'pair:1' && reviewReason === 'relation' ? [attitude('pair:1', 'b')] : [] };
    if (name === 'api.pending-drafts') return { ok: pinPending ? [{ ...attitude('entry:b2', 'in'), id: 'draft:pin', state: 'pending' }] : [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') { return { ok: 'att:pin' }; }
    return { ok: null };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (fn: typeof handler) => { handler = fn; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  return { root, calls, setPinned: (value: boolean) => { pinned = value; }, setPinPending: (value: boolean) => { pinPending = value; }, setPeopleFirstGranted: (value: boolean) => { peopleFirstGranted = value; }, setReviewInspectReject: (value: boolean) => { reviewInspectReject = value; }, setReview: (value: boolean) => { review = value; }, setReviewReason: (value: string) => { reviewReason = value; }, startDelayedRefresh: () => { delayNextStanding = true; handler?.({ type: 'changed' }); }, releaseStanding: () => releaseStanding?.(), changed: async () => { handler?.({ type: 'changed' }); await flush(); } };
}

test('s605_1_ac1_f_pf_1_f_pf_3_people_first_orders_every_page_read', async () => {
  const { root, calls } = await mount();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  expect(Array.from(voices.options, option => option.value)).toContain('people-first'); // C-pf-lens
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  // F-PF-1, F-PF-3, F-SHW-K1: the ladder follows C3's people-first standings.
  expect(root.querySelector('.ladder [data-ladder-subject]')?.getAttribute('data-ladder-subject')).toBe('item:b');
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .ladder-toggle')!.click(); await flush();
  for (const name of ['api.top', 'api.standings', 'api.own', 'api.next-pairs', 'api.inspect']) {
    expect(calls.mock.calls.filter(call => call[0] === name).at(-1)?.[1]?.lens?.voices).toContain('people-first');
  }
  expect(root.querySelector('[data-ladder-subject="item:b"] .certainty-figure')?.textContent).toBe('sure'); // F-PF-3
});

test('s627_ac1_f_pf_2_pin_counts_marks_inspection_and_unpin', async () => {
  const { root, calls, setPinned, setPinPending, changed } = await mount();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(root.querySelector('[data-ladder-subject="item:b"] .pin-action')?.getAttribute('aria-label')).toBe('Pin Beta');
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .pin-action')!.click(); await flush();
  expect(root.querySelector('.notice')?.textContent).toContain('Counted.');
  expect(calls.mock.calls.find(call => call[0] === 'api.pin-as')?.[1]).toMatchObject({ ranking: 'local/ranking#subject.ranking:1', subject: 'item:b', pinned: true, voice: 'self' });
  setPinned(true); await changed();
  expect(root.querySelector('[data-ladder-subject="item:b"] .pin-action')?.getAttribute('aria-label')).toBe('Unpin Beta');
  expect(root.querySelector('.notice')?.textContent).toContain('Counted.');
  setPinPending(false); await changed();
  expect(root.querySelector('.notice')?.textContent).toContain('Counted.');
  expect(root.querySelector('[data-ladder-subject="item:b"] .pin-mark')?.textContent).toContain('Pinned');
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .ladder-toggle')!.click(); await flush();
  expect(root.querySelector('.ladder-detail')?.textContent).toContain('pin');
  expect(root.querySelector('.ladder-detail')?.textContent).toContain('stated');
  expect(root.querySelector('.ladder-detail .kit-voice')?.textContent).toContain('you');
  expect(root.querySelector('.ladder-detail .retract-link')?.getAttribute('href')).toContain('ranking.pin'); // F-APP-K4
  expect(root.querySelector('.ladder-detail .inspection-subject')?.textContent).toContain('Beta'); // #161 entry title
  expect(root.querySelector('.ladder-detail .retract-link')?.getAttribute('aria-label')).toContain('Beta');
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="item:b"] .pin-action')!.click(); await flush();
  expect(calls.mock.calls.filter(call => call[0] === 'api.pin-as').at(-1)?.[1]).toMatchObject({ pinned: false, voice: 'self' });
});

test('s605_2_ac3_f_pf_4_review_question_clears_and_stays_out_of_blind_pair', async () => {
  const { root, setReview, setPinned, changed } = await mount();
  setPinned(true);
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  // F-PF-4, F-WRK-3: self sees the pin question, while the blind pair card does not show it.
  expect(root.querySelector('.review-question')?.textContent).toContain("Your pin on Beta against Alpha disagrees with the agents' order."); // #159
  expect(root.querySelector('.review-question .retract-link')?.getAttribute('href')).toContain('ranking.pin');
  expect(root.querySelector('.review-question .retract-link')?.getAttribute('aria-label')).toContain('Beta against Alpha'); // #163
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

test('s617_4_ac1_people_first_reapproval_clears_previous_ladder', async () => {
  const { root, setPeopleFirstGranted } = await mount();
  expect(root.querySelector('.ladder [data-ladder-subject]')?.getAttribute('data-ladder-subject')).toBe('item:a');
  setPeopleFirstGranted(false);
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('People first needs re-approval on the Attitudes page'); // #160
  expect(root.querySelector('[role="alert"] button')?.textContent).toBe('Open Attitudes'); // P1.5
  expect(root.querySelector('.compare')?.textContent).toContain('Approve People first access to read available pairs.'); // P1.5
  expect(root.querySelector('.ladder [data-ladder-subject]')).toBeNull();
});

test('s617_4_ac1_in_flight_old_lens_cannot_restore_ladder', async () => {
  const { root, setPeopleFirstGranted, startDelayedRefresh, releaseStanding } = await mount();
  startDelayedRefresh(); await flush();
  setPeopleFirstGranted(false);
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true }));
  releaseStanding(); await flush();
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('People first needs re-approval'); // #160
  expect(root.querySelector('.ladder [data-ladder-subject]')).toBeNull();
});

test('s617_4_ac3_rejecting_review_inspect_keeps_neutral_question', async () => {
  const { root, setReviewReason, setReviewInspectReject, changed } = await mount();
  setReviewReason('relation'); setReviewInspectReject(true); await changed();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'people-first'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(root.querySelector('.review-question')?.textContent).toContain('Your preference between Alpha and Beta'); // #162
  expect(root.querySelector('.review-question .retract-link')).toBeNull();
  expect(root.querySelector('.ladder [data-ladder-subject]')).not.toBeNull();
});
