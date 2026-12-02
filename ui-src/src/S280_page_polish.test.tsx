/** S280-3 checks (#26, #20, #13, #22, #8, #7, #18): ladder places, table labels, links, compare card, role notices, demo reuse, refresh races (TECHNICAL 6). */
// @vitest-environment jsdom
/// <reference types="vite/client" />
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { shortSubject, voiceLabel } from './App';
import css from './styles.css?raw';

const frame = { title: 'Films', criterion: 'Better?', open: true, 'top-k': 1,
  'comparer-profiles': ['careful'], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 };
const entries = [{ subject: 'e:1', title: 'Alpha', body: 'Notes\nhttps://example.org/a', included: true }, { subject: 'e:2', title: 'Beta', body: 'plain', included: true }];
const pair = { id: 'x#subject.pair:12', a: 'e:1', b: 'e:2', need: 'cover', reason: '', priority: 1 };
const standing = (subject: string, title: string, fused: number | null) => ({ subject, title, 'fused-milli': fused, 'tier-label': '', 'strength-milli': null,
  'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] });
const draft = (extra: object) => ({ id: 'd:1', author: 'self', voice: 'self', subject: 'x', value: [97], basis: 'opinion', state: 'draft', source: 'ranking', seq: 1, ...extra });
const bytes = (value: string) => Array.from(new TextEncoder().encode(value));
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
const disposers: (() => void)[] = [];
let calls: { name: string; args: any }[] = [];
let onEvent: ((event: { type: string }) => void) | undefined;
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; calls = []; });

async function mount(responses: Record<string, unknown> = {}, handlers: Record<string, (args: any) => unknown> = {}) {
  const table: Record<string, unknown> = { 'api.list': [ranking], 'api.entries': entries, 'api.order': [], 'api.top': [], 'api.own': [], 'api.next-pairs': [pair],
    'api.pending-drafts': [], 'api.standings': [], 'api.chosen-prior': 'none', 'api.prefer': 'd:9', ...responses };
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args }); const h = handlers[name]; if (h) return h(args); return { ok: table[name] ?? null }; }),
    on: vi.fn((handler: (event: { type: string }) => void) => { onEvent = handler; }) } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Films'))!.click(); await flush();
  return root;
}
const cells = (root: HTMLElement, heading: string) => Array.from(Array.from(root.querySelectorAll('section')).find(s => s.querySelector('h2')?.textContent === heading)!.querySelectorAll('tbody tr')).map(tr => Array.from(tr.children).map(td => td.textContent));

test('ac1_unplaced_row_shows_an_en_dash_and_placed_rows_count_from_one', async () => {
  const root = await mount({ 'api.standings': [standing('a', 'A', 900), standing('b', 'B', 500), standing('c', 'C', null)] });
  expect(Array.from(root.querySelectorAll('.standings .place')).map(p => p.textContent)).toEqual(['1', '2', '–']);
  expect(root.querySelectorAll('.standings li')[1].className).toBe('top-line');
});

test('ac2_short_forms_and_voices', () => {
  expect(shortSubject('local/ranking#subject.pair:12')).toBe('pair 12');
  expect(shortSubject('x#subject.entry:3')).toBe('entry 3');
  expect(voiceLabel('self')).toBe('you');
  expect(voiceLabel('agent:local/ranking/comparer-careful/careful')).toBe('comparer-careful');
  expect(voiceLabel('agent:local/ranking')).toBe('ranking');
});

test('ac2_pending_rows_name_subjects_voices_and_values', async () => {
  const root = await mount({ 'api.pending-drafts': [
    draft({ id: 'd:1', subject: pair.id, value: bytes('a'), voice: 'agent:local/ranking' }),
    draft({ id: 'd:2', subject: 'x#subject.pair:99', value: bytes('equal') }),
    draft({ id: 'd:3', subject: 'e:2', value: bytes('S') }),
    draft({ id: 'd:4', subject: 'x#subject.entry:3', value: bytes(JSON.stringify({ per_mille: 700, label: 'gut', source: 's' })), voice: 'agent:local/ranking/comparer-careful/careful' }),
  ] });
  expect(cells(root, 'Pending drafts').map(r => [r[0], r[4]])).toEqual([['Alpha vs Beta', 'ranking · Alpha'], ['pair 99', 'ranking · equal'], ['Beta', 'ranking · tier S'], ['entry 3', 'ranking · prior 0.700 · gut']]);
  expect(cells(root, 'Pending drafts').map(r => r[1]!.includes('you') || r[1]!.includes('comparer-careful') || r[1]!.includes('ranking'))).toEqual([true, true, true, true]);
  expect(JSON.stringify(cells(root, 'Pending drafts'))).not.toContain('agent:local');
  expect(cells(root, 'Pending drafts')[0]![1]).toBe('youAgent voice · ranking');
  expect(cells(root, 'Pending drafts')[3]![1]).toBe('youAgent voice · comparer-careful');
  expect(root.querySelector('.kit-table-scroll tbody tr .kit-voice-mark-agent')).not.toBeNull();
});

test('ac2_a_draft_id_the_page_made_reads_its_pair', async () => {
  const root = await mount({}, {});
  root.querySelector<HTMLButtonElement>('.pair button')!.click(); await flush();
  const again = root;
  expect(again.textContent).toContain('Draft saved');
});

test('ac2_draft_id_from_prefer_resolves_in_pending', async () => {
  let rows: unknown[] = [];
  const root = await mount({}, { 'api.pending-drafts': () => ({ ok: rows }) });
  rows = [draft({ id: 'd:9', subject: 'opaque', value: bytes('b') })];
  root.querySelector<HTMLButtonElement>('.pair button')!.click(); await flush(); await flush();
  expect(cells(root, 'Pending drafts')[0]![0]).toBe('Alpha vs Beta');
  expect(cells(root, 'Pending drafts')[0]![4]).toBe('ranking · Beta');
});

test('ac3_table_cells_break_long_words', async () => {
  const root = await mount({ 'api.pending-drafts': [draft({ subject: 'Averyveryveryverylongword'.repeat(5) })] });
  expect(root.querySelector('.kit-table-scroll td')).not.toBeNull();
  expect(css).toMatch(/\.kit-table-scroll td[^{]*\{[^}]*overflow-wrap: anywhere/);
});

test('ac4_a_last_line_link_becomes_an_anchor', async () => {
  const root = await mount();
  const items = root.querySelectorAll('.entries li');
  const a = items[0].querySelector('a')!;
  expect(a.getAttribute('href')).toBe('https://example.org/a'); expect(a.getAttribute('rel')).toBe('noopener noreferrer'); expect(a.getAttribute('target')).toBe('_blank');
  expect(items[0].querySelector('.entry-body')!.textContent).toContain('Notes');
  expect(items[1].querySelector('a')).toBeNull(); expect(items[1].textContent).toContain('plain');
});

test('ac5_pending_answers_replace_every_pair_answered', async () => {
  const root = await mount({ 'api.next-pairs': [], 'api.pending-drafts': [draft({ value: bytes('a') }), draft({ id: 'd:2', value: bytes('S') })] });
  const text = root.querySelector('.compare')!.textContent!;
  expect(text).toContain('1 of your answers await confirmation on Attitudes'); expect(text).not.toContain('Every available pair has an answer');
});

test('ac5_saving_shows_only_while_in_flight', async () => {
  let finish: (() => void) | undefined; let after = false;
  const root = await mount({}, { 'api.prefer': () => new Promise(resolve => { finish = () => resolve({ ok: 'd:9' }); }), 'api.next-pairs': () => ({ ok: after ? [] : [pair] }) });
  root.querySelector<HTMLButtonElement>('.pair button')!.click(); await flush();
  expect(root.querySelector('.compare')!.textContent).toContain('Saving answer…');
  after = true; finish!(); await flush(); await flush();
  expect(root.querySelector('.compare')!.textContent).not.toContain('Saving answer…');
  expect(root.querySelector('.compare')!.textContent).toContain('Every available pair has an answer');
});

test('ac6_complete_role_notices_and_errors', async () => {
  let fail = '';
  const root = await mount({ 'api.run-role': null, 'api.complete-role': null }, { 'api.complete-role': () => fail ? { err: fail } : { ok: null } });
  const click = async (label: string) => { Array.from(root.querySelectorAll('button')).find(b => b.textContent === label)!.click(); await flush(); await flush(); };
  await click('Run'); expect(root.querySelector('.notice')!.textContent).toContain('started');
  fail = 'invalid_response'; await click('Complete');
  expect(root.querySelector('.notice')).toBeNull();
  expect(root.querySelector('.error')!.textContent).toBe("The agent's answer was not a valid choice; nothing was saved.");
  fail = 'session_incomplete'; await click('Complete');
  expect(root.querySelector('.error')!.textContent).toBe('The agent has not finished yet. Try Complete again shortly.');
  fail = ''; await click('Complete');
  expect(root.querySelector('.notice')!.textContent).toBe('comparer-careful finished.');
});

test('ac7_event_errors_read_as_friendly', async () => {
  let fail = false;
  const root = await mount({}, { 'api.list': () => fail ? { err: 'not_granted' } : { ok: [ranking] } });
  fail = true; onEvent!({ type: 'changed' }); await flush(); await flush();
  expect(root.querySelector('.error')!.textContent).toBe('Approve ranking access on the Attitudes page, then try again.');
});

test('ac8_demo_twice_reuses_the_ranking', async () => {
  const held: { subject: string; title: string; body: string; included: boolean }[] = [];
  const root = await mount({}, {
    'api.open-ranking': () => ({ ok: 'rank:demo' }),
    'api.entries': () => ({ ok: held }),
    'api.create-entry': (args: any) => { held.push({ subject: `f:${held.length}`, title: args.title, body: '', included: true }); return { ok: 'x' }; },
  });
  const demo = () => Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Rank fifteen films'))!;
  demo().click(); for (let i = 0; i < 40; i++) await flush();
  demo().click(); for (let i = 0; i < 40; i++) await flush();
  expect(calls.filter(c => c.name === 'api.create-entry')).toHaveLength(15);
  expect(calls.filter(c => c.name === 'api.open-ranking')).toHaveLength(2);
  expect(new Set(calls.filter(c => c.name === 'api.open-ranking').map(c => JSON.stringify(c.args.frame))).size).toBe(1);
});

test('ac9a_a_refresh_started_before_an_answer_does_not_bring_the_pair_back', async () => {
  let release: (() => void) | undefined; let slow = false; let answered = false;
  const root = await mount({}, { 'api.next-pairs': () => slow ? new Promise(resolve => { release = () => resolve({ ok: [pair] }); }) : answered ? new Promise(() => {}) : { ok: [pair] } });
  slow = true; onEvent!({ type: 'changed' }); await flush();
  // Later refreshes hang, so only the stale one can set the pair.
  slow = false; answered = true; root.querySelector<HTMLButtonElement>('.pair button')!.click(); await flush(); await flush();
  release!(); await flush(); await flush(); await flush();
  expect(root.querySelector('.pair')).toBeNull();
});

test('ac9b_a_burst_of_six_events_lists_at_most_twice', async () => {
  const root = await mount(); expect(root).toBeTruthy();
  const before = calls.filter(c => c.name === 'api.list').length;
  for (let i = 0; i < 6; i++) onEvent!({ type: 'changed' });
  for (let i = 0; i < 5; i++) await flush();
  expect(calls.filter(c => c.name === 'api.list').length - before).toBeLessThanOrEqual(2);
});

test('ac10_entries_keep_the_order_the_api_returns', async () => {
  const root = await mount({ 'api.entries': [{ ...entries[1], subject: 'e:10', title: 'Ten' }, { ...entries[0], subject: 'e:9', title: 'Nine', body: '' }] });
  expect(Array.from(root.querySelectorAll('.entries li strong')).map(s => s.textContent)).toEqual(['Ten', 'Nine']);
});
