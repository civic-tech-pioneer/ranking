/** S301 page regressions for design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 5,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 };
const entries = [{ subject: 'a', title: 'Alpha', body: 'Alpha body\nhttps://example.org/a', included: true }, { subject: 'b', title: 'Beta', body: 'Beta body', included: true },
  { subject: 'c', title: 'Gamma', body: '', included: true }];
const standing = (subject: string, title: string, places: { voice: string; place: number; tier: string }[] = []) => ({ subject, title,
  'strength-milli': 500, 'score-milli': 600, comparisons: 2, split: false, certainty: 'likely', 'fused-milli': 640, 'tier-label': '',
  'prior-milli': null, 'low-milli': 500, 'high-milli': 780, places });
const disposers: (() => void)[] = [];
let responses: Record<string, unknown> = {};
let onEvent: ((event: { type: string }) => void) | undefined;
let reduced = false;
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; onEvent = undefined; vi.useRealTimers(); vi.restoreAllMocks(); });
async function mount(standings: unknown[], withPair = false) {
  responses = { 'api.list': [ranking], 'api.entries': entries, 'api.order': [], 'api.top': [], 'api.own': [], 'api.next-pairs': withPair ? [{id:'pair:1',a:'a',b:'b',need:'',reason:'',priority:1}] : [],
    'api.pending-drafts': [], 'api.entry-inspections': entries.map(entry => ({ entry: entry.subject, rows: [] })), 'api.standings': standings, 'api.chosen-prior': 'none', 'api.inspect': [] };
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args?: {target?: string; lens?: {voices?: string[]; basis?: string}}) => ({ ok: name === 'api.inspect' && args?.target === 'self' ? (typeof responses['api.inspect:self'] === 'function' ? (responses['api.inspect:self'] as (args: unknown) => unknown)(args) : responses['api.inspect:self'] ?? []) : name === 'api.inspect' && args?.target === 'b' ? [{id:'preference:2',author:'other',voice:'self',subject:'b',value:Array.from(new TextEncoder().encode('Beta preference')),basis:'opinion',state:'current',source:'test',seq:1}] : responses[name] ?? null })),
    on: vi.fn((handler: (event: { type: string }) => void) => { onEvent = handler; }),
  } });
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: reduced }) });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  return root;
}
const changed = async (standings: unknown[]) => { responses['api.standings'] = standings; onEvent!({ type: 'changed' }); await flush(); };

test('regress_S301_movement_mark_survives_an_unchanged_refresh', async () => {
  // F-SHW-K1: a place swap shows a visible movement mark.
  const root = await mount([standing('a', 'Alpha'), standing('b', 'Beta')]);
  await changed([standing('b', 'Beta'), standing('a', 'Alpha')]);
  expect(root.querySelector('[data-ladder-subject="b"]')!.textContent).toContain('Up 1 place');
  await changed([standing('b', 'Beta'), standing('a', 'Alpha')]);
  expect(root.querySelector('[data-ladder-subject="b"]')!.textContent).toContain('Up 1 place');
  await new Promise(resolve => setTimeout(resolve, 1550));
  expect(root.querySelector('[data-ladder-subject="b"]')!.textContent).not.toContain('Up 1 place');
});
test('regress_S301_removed_row_fades_out', async () => {
  const root = await mount([standing('a', 'Alpha'), standing('b', 'Beta')]);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    const top = this.classList.contains('ladder-wrap') ? 100 : this.dataset.ladderSubject === 'b' ? 140 : 100;
    return { top, bottom:top+40, left:0, right:200, width:200, height:40, x:0, y:top, toJSON:()=>({}) } as DOMRect;
  });
  await changed([standing('a', 'Alpha')]);
  expect(root.querySelector<HTMLElement>('[data-leaving-subject="b"]')?.style.top).toBe('40px');
  await new Promise(resolve => setTimeout(resolve, 300));
  expect(root.querySelector('[data-leaving-subject="b"]')).toBeNull();
});
test('regress_S301_author_lines_connect_matching_group_and_author_rows', async () => {
  // F-SHW-K3: the per-author columns connect the same entry in two orders.
  const p = (you: number, bot: number) => [{ voice: 'self', place: you, tier: '' }, { voice: 'agent:x/careful', place: bot, tier: '' }];
  const root = await mount([standing('a', 'Alpha', p(3, 1)), standing('b', 'Beta', p(1, 3)), standing('c', 'Gamma', p(2, 2))]);
  const panel = root.querySelector('.author-columns')!;
  const columns = Array.from(panel.querySelectorAll<HTMLElement>('.author-column'));
  expect(columns.length).toBe(2);
  expect(panel.querySelectorAll('.group-rail')).toHaveLength(1);
  let previous = Array.from(panel.querySelectorAll('.group-rail .author-entry')).map(e => e.getAttribute('data-subject'));
  for (const column of columns) {
    const own = Array.from(column.querySelectorAll('.author-list .author-entry')).map(e => e.getAttribute('data-subject'));
    for (const line of Array.from(column.querySelectorAll('svg line'))) {
      const left = previous[(Number(line.getAttribute('y1')) - 20) / 40];
      const right = own[(Number(line.getAttribute('y2')) - 20) / 40];
      expect(left).toBe(right);
    }
    previous = own;
  }
  expect(root.querySelectorAll('.author-lines[height="120"]')).toHaveLength(2);
});
test('regress_S301_row_detail_is_target_scoped_and_has_body_link', async () => {
  // F-APP-K4: this test checks the named behavior in its assertions below.
  const root = await mount([standing('a','Alpha'), standing('b','Beta')]);
  root.querySelector<HTMLElement>('[data-ladder-subject="a"]')!.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter',bubbles:true})); await flush();
  const detail = root.querySelector('[data-ladder-subject="a"] .ladder-detail')!;
  expect(detail.textContent).toContain('Alpha body');
  expect(detail.querySelector('a')?.getAttribute('href')).toBe('https://example.org/a');
  const inspectButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.entries button')).filter(b => b.textContent === 'Inspect');
  inspectButtons[1].click(); await flush();
  expect(root.querySelector('.card:last-child')?.textContent).toContain('Beta preference');
  expect(detail.textContent).not.toContain('Beta preference');
  expect(detail.textContent).toContain('Inspect this entry again');
  root.querySelector<HTMLElement>('[data-ladder-subject="a"] .figures')!.click(); await flush();
  expect(root.querySelector('[data-ladder-subject="a"] .ladder-detail')).toBeNull();
});
test('s318_ac1_place_and_empty_row_open_but_detail_does_not_close', async () => {
  const root = await mount([standing('a','Alpha'), standing('b','Beta')]);
  const row = root.querySelector<HTMLElement>('[data-ladder-subject="a"]')!;
  row.querySelector<HTMLElement>('.place')!.click(); await flush();
  expect(row.querySelector('.ladder-detail')).not.toBeNull();
  row.querySelector<HTMLElement>('.ladder-detail')!.click(); await flush();
  expect(row.querySelector('.ladder-detail')).not.toBeNull();
  row.querySelector<HTMLElement>('.standing')!.click(); await flush();
  expect(row.querySelector('.ladder-detail')).toBeNull();
});
test('s318_ac2_reopening_keeps_known_pair_names_in_pending_drafts', async () => {
  const root = await mount([standing('a','Alpha'), standing('b','Beta')], true);
  responses['api.next-pairs'] = [];
  responses['api.pending-drafts'] = [{id:'draft:1',author:'self',voice:'self',subject:'pair:1',value:[97],basis:'opinion',state:'draft',source:'ranking',seq:1}];
  onEvent!({type:'changed'}); await flush();
  const pending = () => Array.from(root.querySelectorAll('.card')).find(card => card.querySelector('h2')?.textContent === 'Pending drafts')!;
  expect(pending().textContent).toContain('Alpha vs Beta');
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  expect(pending().textContent).toContain('Alpha vs Beta');
  expect(pending().textContent).not.toContain('pair 1');
});
test('s318_ac4_inspection_without_rows_says_so', async () => {
  const root = await mount([standing('a','Alpha')]);
  responses['api.inspect:self'] = [];
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent === 'Your preferences')!.click(); await flush();
  const card = Array.from(root.querySelectorAll('.card')).find(c => c.querySelector('h2')?.textContent === 'Inspection')!;
  expect(card.textContent).toContain('No preferences yet.');
  expect(card.querySelector('table')).toBeNull();
});
test('s318_ac4_pair_note_clears_when_typed_id_changes', async () => {
  const root = await mount([standing('a','Alpha')]);
  const field = root.querySelector<HTMLInputElement>('.pair-inspection input')!;
  field.value = 'pair:none'; field.dispatchEvent(new Event('input',{bubbles:true}));
  root.querySelector<HTMLButtonElement>('.pair-inspection button')!.click(); await flush();
  expect(root.querySelector('.pair-inspection [role="status"]')).not.toBeNull();
  field.value = 'pair:other'; field.dispatchEvent(new Event('input',{bubbles:true})); await flush();
  expect(root.querySelector('.pair-inspection [role="status"]')).toBeNull();
});
test('s318_ac4_pair_check_is_busy_while_it_runs', async () => {
  const root = await mount([standing('a','Alpha')]);
  let release: (rows: unknown[]) => void = () => {};
  responses['api.inspect:self'] = () => new Promise(resolve => { release = resolve; });
  const field = root.querySelector<HTMLInputElement>('.pair-inspection input')!;
  field.value = 'pair:none'; field.dispatchEvent(new Event('input',{bubbles:true}));
  const button = root.querySelector<HTMLButtonElement>('.pair-inspection button')!;
  button.click(); await flush();
  expect(button.disabled).toBe(true);
  release([]); await flush();
  expect(button.disabled).toBe(false);
});
test('s318_ac4_prior_answer_is_listed_after_opening_the_page', async () => {
  const root = await mount([standing('a','Alpha'), standing('b','Beta')]);
  responses['api.inspect:self'] = [{id:'preference:old',author:'self',voice:'self',subject:'pair:older',value:[97],basis:'opinion',state:'current',source:'test',seq:1}];
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  expect(root.querySelector('.pair-inspection .answered-pair')?.textContent).toBe('pair older');
});
test('regress_S301_pair_inspection_requires_own_answer_and_never_opens_current_pair', async () => {
  const root = await mount([standing('a','Alpha'), standing('b','Beta')], true);
  const card = root.querySelector('.compare')!;
  expect(card.textContent).toContain('More useful now');
  expect(card.textContent).not.toMatch(/strength|place|author|Inspect pair/i);
  expect(root.querySelectorAll('.pair-inspection .answered-pair')).toHaveLength(0);
  const field = root.querySelector<HTMLInputElement>('.pair-inspection input')!;
  field.value = 'pair:1'; field.dispatchEvent(new Event('input',{bubbles:true}));
  root.querySelector<HTMLButtonElement>('.pair-inspection button')!.click(); await flush();
  expect(root.querySelector('.pair-inspection')?.textContent).toContain('Answer this pair before inspecting it');
  expect(Array.from(root.querySelectorAll('.card h2')).some(h => h.textContent === 'Inspection')).toBe(false);
  const calls = vi.mocked(window.watane.call).mock.calls;
  expect(calls.some(([name,args]) => name === 'api.inspect' && (args as {target:string}).target === 'pair:1')).toBe(false);
  responses['api.next-pairs'] = [];
  root.querySelector<HTMLButtonElement>('.compare .pair button')!.click(); await flush();
  expect(root.querySelectorAll('.pair-inspection .answered-pair')).toHaveLength(1);
  root.querySelector<HTMLButtonElement>('.pair-inspection .answered-pair')!.click(); await flush();
  expect(root.querySelector('.card:last-child')?.textContent).toContain('pair:1');
  field.value = 'pair:unanswered'; field.dispatchEvent(new Event('input',{bubbles:true}));
  root.querySelector<HTMLButtonElement>('.pair-inspection button')!.click(); await flush();
  expect(root.querySelector('.pair-inspection')?.textContent).toContain('Only pairs you have answered');
  field.value = 'pair:older'; field.dispatchEvent(new Event('input',{bubbles:true}));
  responses['api.inspect:self'] = [{id:'preference:old',author:'self',voice:'self',subject:'pair:older',value:[97],basis:'opinion',state:'current',source:'test',seq:1}];
  root.querySelector<HTMLButtonElement>('.pair-inspection button')!.click(); await flush();
  expect(root.querySelector('.card:last-child')?.textContent).toContain('pair:older');
});
test('regress_S301_reduced_motion_skips_animations', async () => {
  const animate = vi.fn(() => ({}));
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    const index = this.dataset.ladderSubject ? Array.from(this.parentElement?.children ?? []).indexOf(this) : 0;
    return { top:index*40, bottom:index*40+40, left:0, right:200, width:200, height:40, x:0, y:index*40, toJSON:()=>({}) } as DOMRect;
  });
  const root = await mount([standing('a','Alpha'),standing('b','Beta')]);
  animate.mockClear();
  await changed([standing('b','Beta'),standing('a','Alpha')]);
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(animate).toHaveBeenCalled();
  animate.mockClear(); reduced = true;
  await changed([standing('a','Alpha'),standing('b','Beta'),standing('c','Gamma')]);
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(animate).not.toHaveBeenCalled();
  expect(root.querySelector('.ladder')).not.toBeNull();
  reduced = false;
});

test('regress_S301_author_columns_follow_lens_standings', async () => {
  const both = [{voice:'self',place:1,tier:''},{voice:'agent:x/careful',place:2,tier:''}];
  const root = await mount([standing('a','Alpha',both)]);
  expect(root.querySelectorAll('.author-column')).toHaveLength(2);
  responses['api.standings'] = [standing('a','Alpha',[{voice:'self',place:1,tier:''}])];
  const select = root.querySelector<HTMLSelectElement>('.kit-lens select')!;
  select.value='people'; select.dispatchEvent(new Event('change',{bubbles:true})); await flush();
  expect(root.querySelectorAll('.author-column')).toHaveLength(1);
});

test('regress_S301_pair_list_skips_a_seen_unanswered_pair', async () => {
  const root = await mount([standing('a','Alpha'), standing('b','Beta')], true);
  responses['api.next-pairs'] = [{id:'pair:2',a:'b',b:'c',need:'',reason:'',priority:1}];
  onEvent!({type:'changed'}); await flush();
  expect(root.querySelector('.compare')?.textContent).toContain('Beta');
  expect(root.querySelectorAll('.pair-inspection .answered-pair')).toHaveLength(0);
  expect(root.querySelector('.pair-inspection')?.textContent).not.toContain('Alpha vs Beta');
});

test('regress_S301_author_columns_list_own_places_in_order', async () => {
  const p = (self: number, agent: number) => [
    {voice:'self',place:self,tier:''}, {voice:'agent:x/careful',place:agent,tier:''}, {voice:'tiers-only',place:0,tier:'S'}];
  const root = await mount([
    standing('a','Alpha',p(3,1)), standing('b','Beta',p(1,4)),
    standing('c','Gamma',p(2,2)), standing('d','Delta',p(0,3)),
  ]);
  const orders = Array.from(root.querySelectorAll('.author-column')).map(column =>
    Array.from(column.querySelectorAll('.author-list .author-entry')).map(row => row.getAttribute('data-subject')));
  expect(orders).toEqual([['b','c','a'],['a','c','d','b']]);
});

test('regress_S301_answered_pair_is_found_under_any_lens', async () => {
  const root = await mount([standing('a','Alpha'), standing('b','Beta')], true);
  responses['api.inspect:self'] = (args: {lens?: {voices?: string[]; basis?: string}}) =>
    args.lens?.voices?.length === 0 && args.lens?.basis === 'both'
      ? [{id:'preference:old',author:'self',voice:'self',subject:'pair:older',value:[97],basis:'opinion',state:'current',source:'test',seq:1}]
      : [];
  const select = root.querySelector<HTMLSelectElement>('.kit-lens select')!;
  select.value='agents'; select.dispatchEvent(new Event('change',{bubbles:true})); await flush();
  const field = root.querySelector<HTMLInputElement>('.pair-inspection input')!;
  field.value='pair:older'; field.dispatchEvent(new Event('input',{bubbles:true}));
  root.querySelector<HTMLButtonElement>('.pair-inspection button')!.click(); await flush();
  expect(root.querySelector('.card:last-child')?.textContent).toContain('pair:older');
  expect(vi.mocked(window.watane.call).mock.calls.some(([name,args]) => name === 'api.inspect' &&
    (args as {target?:string;lens?:{voices?:string[];basis?:string}}).target === 'self' &&
    (args as {lens?:{voices?:string[];basis?:string}}).lens?.voices?.length === 0)).toBe(true);
});

test('regress_S301_deputy_ladder_summary_and_voice_labels', async () => {
  const rows = [{...standing('a','Alpha',[{voice:'self',place:1,tier:''},{voice:'agent:x/y/careful/1',place:2,tier:''}]), 'tier-label':'A'}, standing('b','Beta')];
  const root = await mount(rows);
  const first = root.querySelector('[data-ladder-subject="a"]')!;
  expect(first.querySelector('.figures')?.textContent).not.toContain('no tier');
  expect(first.querySelector('.tier-figure')).toBeNull();
  expect(first.querySelector('.figures')?.textContent).not.toContain('prior –');
  expect(first.querySelector('.places')?.textContent).toContain('you');
  expect(first.querySelector('.places')?.textContent).toContain('careful-1');
  expect(first.querySelector('.places')?.textContent).not.toContain('agent:x/y/careful/1');
});

test('regress_S301_deputy_page_order_puts_work_before_forms', async () => {
  const root = await mount([standing('a','Alpha')]);
  const sections = Array.from(root.querySelectorAll('.content > section'));
  const index = (name: string) => sections.findIndex(section => section.classList.contains(name) || section.querySelector('h2')?.textContent === name || section.querySelector('.eyebrow')?.textContent === name);
  expect(index('compare')).toBeLessThan(index('Top 5'));
  expect(index('Top 5')).toBeLessThan(index('Frame'));
  expect(index('Frame')).toBeLessThan(index('Entries'));
  expect(index('Entries')).toBeLessThan(index('Agents'));
  expect(index('Pending drafts')).toBe(-1);
});

test('regress_S301_pending_count_matches_visible_rows', async () => {
  const root = await mount([standing('a','Alpha'),standing('b','Beta')], true);
  responses['api.pending-drafts'] = [
    {id:'draft:1',author:'self',voice:'agent:x/careful',subject:'pair:1',value:[97],basis:'opinion',state:'draft',source:'test',seq:1},
    {id:'draft:2',author:'self',voice:'self',subject:'pair:old',value:[97],basis:'opinion',state:'draft',source:'test',seq:2},
  ];
  onEvent!({type:'changed'}); await flush();
  const section = Array.from(root.querySelectorAll('section')).find(node => node.querySelector('h2')?.textContent === 'Pending drafts')!;
  expect(section.querySelectorAll('tbody tr')).toHaveLength(1);
  expect(section.querySelector('p')?.textContent).toContain('1 awaiting confirmation');
});

test('s327_ac3_card_asks_criterion_and_shows_both_entry_bodies', async () => {
  // #42: the comparison uses the ranking's criterion and the entries' descriptions.
  const root = await mount([standing('a', 'Alpha'), standing('b', 'Beta')], true);
  expect(root.querySelector('.compare-criterion')?.textContent).toBe('Which is higher on More useful now?');
  expect(Array.from(root.querySelectorAll('.pair-body')).map(node => node.textContent)).toEqual(['Alpha body\nhttps://example.org/a', 'Beta body']);
});

test('s327_ac1_place_swap_animates_and_reduced_motion_jumps', async () => {
  // F-SHW-K1, #38: movement animates only when the user permits motion.
  const animate = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
  const root = await mount([standing('a', 'Alpha'), standing('b', 'Beta')]);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
    const subject = this.dataset.ladderSubject;
    const position = subject ? Array.from(root.querySelectorAll('[data-ladder-subject]')).findIndex(node => node === this) : 0;
    const top = position * 40;
    return { top, bottom: top + 40, left: 0, right: 200, width: 200, height: 40, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
  });
  await changed([standing('b', 'Beta'), standing('a', 'Alpha')]);
  await flush();
  expect(animate).toHaveBeenCalled();
  expect(root.querySelector('[data-ladder-subject="b"]')?.textContent).toContain('Up 1 place');
  animate.mockClear();
  reduced = true;
  await changed([standing('a', 'Alpha'), standing('b', 'Beta')]);
  await flush();
  expect(animate).not.toHaveBeenCalled();
  expect(root.querySelector('[data-ladder-subject="b"]')?.textContent).toContain('Down 1 place');
  reduced = false;
});

test('s330_ac2_authors_without_preferences_have_no_column', async () => {
  // F-SHW-K3: the panel explains an empty author order under the lens.
  const root = await mount([standing('a', 'Alpha'), standing('b', 'Beta')]);
  expect(root.querySelectorAll('.author-column')).toHaveLength(0);
  expect(root.querySelector('.author-empty-note')?.textContent).toContain('Authors without preferences');
  expect(root.querySelector('.author-scroll-hint')).toBeNull();
});

test('s330_ac1_every_shared_entry_has_one_connector', async () => {
  // F-SHW-K3: each entry an author places is joined to the same entry in the column on its left.
  const p = (you: number, bot: number) => [{ voice: 'self', place: you, tier: '' }, { voice: 'agent:x/careful', place: bot, tier: '' }];
  const root = await mount([standing('a', 'Alpha', p(3, 1)), standing('b', 'Beta', p(1, 3)), standing('c', 'Gamma', p(2, 2))]);
  for (const column of Array.from(root.querySelectorAll('.author-column')))
    expect(column.querySelectorAll('svg line')).toHaveLength(3);
});

test('s330_ac2_note_disappears_when_an_author_is_counted', async () => {
  // F-SHW-K3: the empty note is reserved for a lens with no placed author.
  const root = await mount([standing('a', 'Alpha', [{ voice: 'self', place: 1, tier: '' }])]);
  expect(root.querySelector('.author-column')).not.toBeNull();
  expect(root.querySelector('.author-empty-note')).toBeNull();
});
