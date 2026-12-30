/** Page action checks for issue #10 (frame, entries, compare, order refresh, hand-off), owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 1,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 };
const entries = [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }];
const pairs = [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }];
const row = (subject: string, title: string, extra: object = {}) => ({ subject, title, 'strength-milli': 500, 'score-milli': 600, comparisons: 2, split: false, certainty: 'sure', ...extra });
const standing = (subject: string, title: string, extra: object = {}) => ({ ...row(subject, title), 'fused-milli': 640, 'tier-label': '', 'prior-milli': null,
  'low-milli': 500, 'high-milli': 780, places: [], ...extra });
const calls: { name: string; args: unknown }[] = [];
const disposers: (() => void)[] = [];
let responses: Record<string, unknown> = {};
let onEvent: ((event: { type: string; function?: string }) => void) | undefined;
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; calls.length = 0; onEvent = undefined; });

async function mount(extra: Record<string, unknown> = {}) {
  responses = { 'api.list': [ranking], 'api.entries': entries, 'api.entry-inspections': entries.map(entry => ({ entry: entry.subject, rows: [] })), 'api.order': [], 'api.top': [], 'api.own': [], 'api.next-pairs': pairs,
    'api.prefer': 'draft:1', 'api.pending-drafts': [], 'api.standings': [], 'api.chosen-prior': 'none', ...extra };
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args }); return { ok: responses[name] ?? null }; }),
    on: vi.fn((handler: (event: { type: string; function?: string }) => void) => { onEvent = handler; }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  return root;
}
const button = (root: HTMLElement, text: string) => Array.from(root.querySelectorAll('button')).find(b => b.textContent === text)!;
const field = (root: HTMLElement, label: string) => Array.from(root.querySelectorAll('label')).find(l => l.textContent?.startsWith(label))!.querySelector('input')!;
const type = (input: HTMLInputElement, value: string) => { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); };
const last = (name: string) => calls.filter(call => call.name === name).at(-1)?.args;

test('ac1_frame_form_sends_set_frame_with_the_edited_frame', async () => {
  // F-RNK-2: this test checks the named behavior in its assertions below.
  // F-APP-K2: the page's frame editor sends the changed title, criterion and top-k.
  const root = await mount();
  const form = Array.from(root.querySelectorAll<HTMLElement>('section.card')).find(s => s.querySelector('.eyebrow')?.textContent === 'Frame')!;
  type(field(form, 'Title'), 'Renamed'); type(field(form, 'Criterion'), 'Most urgent'); type(field(form, 'Top'), '3');
  button(root, 'Save frame').click(); await flush();
  expect(last('api.set-frame')).toEqual({ ranking: 'local/ranking#subject.ranking:1', frame: { ...frame, title: 'Renamed', criterion: 'Most urgent', 'top-k': 3 } });
});

test('ac1_add_sends_the_typed_subjects_and_remove_sends_the_entry', async () => {
  // F-RNK-3: this test checks the named behavior in its assertions below.
  const root = await mount();
  type(field(root, 'Existing subject ids'), 'x, y ,'); button(root, 'Add subjects').click(); await flush();
  expect(last('api.add')).toEqual({ ranking: 'local/ranking#subject.ranking:1', subjects: ['x', 'y'] });
  const beta = Array.from(root.querySelectorAll('.entries li')).find(li => li.textContent?.includes('Beta'))!;
  Array.from(beta.querySelectorAll('button')).find(b => b.textContent === 'Remove')!.click(); await flush();
  expect(last('api.remove')).toEqual({ ranking: 'local/ranking#subject.ranking:1', subjects: ['b'] });
});

test('ac2_comparing_sends_a_b_or_equal_as_picked', async () => {
  for (const [pick, choice] of [['right', 'b'], ['equal', 'equal'], ['left', 'a']] as const) {
    const root = await mount();
    const pairButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.pair button'));
    const target = pick === 'left' ? pairButtons[0] : pick === 'right' ? pairButtons[1] : root.querySelector<HTMLButtonElement>('button.equal')!;
    target.click(); await flush();
    expect(last('api.prefer-as')).toEqual({ ranking: 'local/ranking#subject.ranking:1', a: 'a', b: 'b', choice, basis: 'opinion', voice: 'self' });
    for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; calls.length = 0;
  }
});

test('ac3_order_changed_event_refreshes_and_rows_render_split_counts_topk_and_own_order', async () => {
  // F-SHW-K4: this test checks the named behavior in its assertions below.
  const root = await mount();
  expect(root.querySelector('.standings li')).toBeNull();
  const before = calls.filter(call => call.name === 'api.standings').length;
  responses['api.standings'] = [standing('a', 'Alpha', { split: true }), standing('b', 'Beta', { certainty: 'likely' })];
  responses['api.top'] = [row('a', 'Alpha', { split: true }), row('b', 'Beta', { certainty: 'likely' }), row('c', 'Gamma')];
  responses['api.order'] = [row('a', 'Alpha'), row('b', 'Beta')];
  responses['api.own'] = [{ subject: 'b', 'own-score-milli': 7000 }];
  onEvent!({ type: 'event', function: 'order-changed' }); await flush(); await flush();
  expect(calls.filter(call => call.name === 'api.standings').length).toBeGreaterThan(before);
  const [first, second] = Array.from(root.querySelectorAll('.standings li'));
  expect(first.textContent).toContain('Alpha'); expect(first.querySelector('.split')).not.toBeNull();
  expect(second.querySelector('.split')).toBeNull(); expect(second.className).toBe('top-line');
  const top = Array.from(root.querySelectorAll('section')).find(s => s.querySelector('h2')?.textContent === 'Top 1')!;
  expect(top.querySelector('p')!.textContent).toBe('2 sure · 1 likely');
  const own = Array.from(top.querySelectorAll('h3')).find(h => h.textContent === 'Your order')!.nextElementSibling!;
  expect(own.textContent).toContain('Beta · 7.0 / 9');
});

test('ac4_open_attitudes_to_confirm_calls_open_attitudes', async () => {
  const root = await mount({ 'api.pending-drafts': [{ id: 'draft:1', author: 'self', voice: 'agent:local/ranking', subject: 'pair:1', value: [97], basis: 'opinion', state: 'draft', source: 'ranking', seq: 1 }] });
  button(root, 'Open Attitudes to confirm').click(); await flush();
  expect(calls.filter(call => call.name === 'api.open-attitudes')).toHaveLength(1);
  expect(root.textContent).toContain('Use Attitudes to confirm drafts');
});
