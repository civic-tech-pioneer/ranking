/** Ranking interaction checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 5,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 };
const calls: { name: string; args: unknown }[] = [];
const disposers: (() => void)[] = [];
const responses: Record<string, unknown> = {
  'api.list': [ranking], 'api.entries': [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }],
  'api.order': [], 'api.top': [], 'api.own': [], 'api.next-pairs': [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }],
  'api.prefer': 'draft:1', 'api.pending-drafts': [], 'api.standings': [], 'api.chosen-prior': 'none',
};
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; calls.length = 0; });
test('ac2_pair_choice_sends_a_draft_and_shows_entry_titles', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args }); return { ok: responses[name] ?? null }; }),
    on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root));
  await flush();
  const rankingButton = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'));
  expect(rankingButton).toBeDefined(); rankingButton!.click(); await flush();
  expect(root.textContent).toContain('Alpha'); expect(root.textContent).toContain('Beta');
  const left = Array.from(root.querySelectorAll<HTMLButtonElement>('.pair button'))[0];
  expect(left).toBeDefined(); left.click(); await flush();
  expect(calls.find(call => call.name === 'api.prefer')?.args).toMatchObject({ ranking: 'rank:1', a: 'a', b: 'b', choice: 'a', mode: 'draft' });
});

test('f1_4_two_keys_during_send_answer_one_pair', async () => {
  let finish: ((value: { ok: string }) => void) | undefined;
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn((name: string, args: unknown) => {
      calls.push({ name, args });
      if (name === 'api.prefer') return new Promise(resolve => { finish = resolve; });
      return Promise.resolve({ ok: responses[name] ?? null });
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click();
  await flush();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  await flush();
  expect(calls.filter(call => call.name === 'api.prefer')).toHaveLength(1);
  expect(root.querySelector('.pair')).toBeNull();
  finish?.({ ok: 'draft:1' }); await flush();
});

test('f1_3_demo_batches_fifteen_entries_under_event_flood', async () => {
  let onEvent: ((event: { type: string }) => void) | undefined;
  let count = 0;
  const filmEntries: { subject: string; title: string; body: string; included: boolean }[] = [];
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => {
      calls.push({ name, args });
      if (name === 'api.list') return { ok: count ? [{ ...ranking, id: 'rank:demo', space: 'ranking-films-demo' }] : [] };
      if (name === 'api.open-ranking') return { ok: 'rank:demo' };
      if (name === 'api.create-entry') {
        const title = (args as { title: string }).title;
        filmEntries.push({ subject: `film:${++count}`, title, body: '', included: true });
        for (let i = 0; i < 6; i++) onEvent?.({ type: 'event' });
        return { ok: `film:${count}` };
      }
      if (name === 'api.entries') return { ok: filmEntries };
      if (name === 'api.next-pairs') return { ok: [{ id: 'pair:demo', a: 'film:1', b: 'film:2', need: 'cover', reason: '', priority: 1 }] };
      return { ok: responses[name] ?? [] };
    }), on: vi.fn((handler: (event: { type: string }) => void) => { onEvent = handler; }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  for (let i = 0; i < 30 && count < 15; i++) await flush();
  await flush();
  expect(count).toBe(15);
  expect(calls.filter(call => call.name === 'api.list').length).toBeLessThan(5);
  expect(root.textContent).toContain('Recorded demo cassette');
});

test('f1_6_pending_drafts_are_visible_with_attitudes_handoff', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => {
      calls.push({ name, args });
      if (name === 'api.pending-drafts') return { ok: [{ id: 'draft:1', author: 'self',
        voice: 'agent:local/ranking', subject: 'pair:1', value: [97], basis: 'opinion',
        state: 'draft', source: 'ranking', seq: 1 }] };
      return { ok: responses[name] ?? null };
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click();
  await flush();
  expect(root.textContent).toContain('Pending drafts');
  expect(root.textContent).toContain('1 awaiting confirmation');
  expect(root.textContent).toContain('Open Attitudes to confirm');
});

const standing = (extra: object) => ({ subject: 'a', title: 'Alpha', 'fused-milli': 640, 'tier-label': 'A', 'strength-milli': 500, 'prior-milli': 700,
  'prior-label': 'gut', 'prior-source': 'ranking page', comparisons: 3, split: true, certainty: 'sure', 'low-milli': 500, 'high-milli': 780,
  places: [{ voice: 'self', place: 1, tier: 'B' }, { voice: 'self', place: 2, tier: 'A' }, { voice: 'agent:x', place: 2, tier: 'C' }], ...extra });
async function mount(chosen: string, rows: object[]) {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args });
      if (name === 'api.chosen-prior') return { ok: chosen };
      if (name === 'api.standings') return { ok: rows };
      return { ok: responses[name] ?? null }; }),
    on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  return root;
}

test('ac1_prior_select_shows_choice_and_calls_choose_prior', async () => {
  const root = await mount('tiers', []);
  const select = root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')!;
  expect(select.value).toBe('tiers');
  select.value = 'stated'; select.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(calls.find(call => call.name === 'api.choose-prior')?.args).toEqual({ ranking: 'rank:1', prior: 'stated' });
});

test('ac2_tier_board_places_own_newest_tier_and_saves_a_draft', async () => {
  const root = await mount('tiers', [standing({}), standing({ subject: 'b', title: 'Beta', places: [] })]);
  const column = (tier: string) => root.querySelector(`.tier-column[data-tier="${tier}"]`)!;
  expect(column('A').textContent).toContain('Alpha'); expect(column('unplaced').textContent).toContain('Beta');
  root.querySelector<HTMLButtonElement>('button[aria-label="Place Beta in tier S"]')!.click(); await flush();
  expect(calls.find(call => call.name === 'api.tier')?.args).toEqual({ ranking: 'rank:1', subject: 'b', tier: 'S', mode: 'draft' });
  expect(root.textContent).toContain('awaits confirmation on Attitudes');
  calls.length = 0;
  column('A').querySelector('.tier-chip')!.dispatchEvent(new Event('dragstart', { bubbles: true }));
  column('D').dispatchEvent(new Event('drop', { bubbles: true, cancelable: true })); await flush();
  expect(calls.find(call => call.name === 'api.tier')?.args).toMatchObject({ subject: 'a', tier: 'D', mode: 'draft' });
});

test('ac2_tier_board_is_hidden_without_tiers', async () => {
  const root = await mount('none', [standing({})]);
  expect(root.querySelector('.tier-board')).toBeNull();
});

test('ac3_stated_prior_row_saves_a_draft_and_shows_source', async () => {
  const root = await mount('stated', [standing({})]);
  expect(root.querySelector('.prior-row')!.textContent).toContain('gut');
  expect(root.querySelector('.prior-row')!.textContent).toContain('ranking page');
  const [num, label] = Array.from(root.querySelectorAll<HTMLInputElement>('.prior-row input'));
  num.value = '800'; num.dispatchEvent(new Event('input', { bubbles: true }));
  label.value = 'sure bet'; label.dispatchEvent(new Event('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save prior')!.click(); await flush();
  expect(calls.find(call => call.name === 'api.prior')?.args).toEqual({ ranking: 'rank:1', subject: 'a', 'per-mille': 800, label: 'sure bet', source: 'ranking page', mode: 'draft' });
});

test('ac4_ladder_renders_standings', async () => {
  const root = await mount('none', [standing({}), standing({ subject: 'b', title: 'Beta', 'fused-milli': null, split: false, certainty: 'likely', places: [] })]);
  const [first, second] = Array.from(root.querySelectorAll('.standings li'));
  for (const part of ['Alpha', '0.640', 'strength 0.500', 'prior 0.700', '3 comparisons', '0.500 to 0.780', 'sure', 'Split', 'agent:x: #2 C']) expect(first.textContent).toContain(part);
  expect(second.textContent).toContain('no signal'); expect(second.textContent).toContain('likely');
});

test('f1_2_tier_board_keeps_own_tier_under_a_lens_without_self', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args });
      if (name === 'api.chosen-prior') return { ok: 'tiers' };
      if (name === 'api.standings') {
        const voices = (args as { lens: { voices: string[] } }).lens.voices;
        return { ok: [standing({ places: voices.includes('agents') ? [] : [{ voice: 'self', place: 1, tier: 'A' }] })] };
      }
      return { ok: responses[name] ?? null }; }),
    on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  const column = (tier: string) => root.querySelector(`.tier-column[data-tier="${tier}"]`)!;
  expect(column('A').textContent).toContain('Alpha');
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'agents'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush(); await flush();
  expect(column('A').textContent).toContain('Alpha');
  expect(column('unplaced').textContent).not.toContain('Alpha');
});
