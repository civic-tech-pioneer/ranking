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
  'api.prefer': 'draft:1', 'api.pending-drafts': [],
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
