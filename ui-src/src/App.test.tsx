/** Ranking interaction checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 5,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 };
const calls: { name: string; args: unknown }[] = [];
const responses: Record<string, unknown> = {
  'api.list': [ranking], 'api.entries': [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }],
  'api.order': [], 'api.top': [], 'api.own': [], 'api.next-pairs': [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }],
  'api.prefer': 'draft:1',
};
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { document.body.innerHTML = ''; calls.length = 0; });
test('ac2_pair_choice_sends_a_draft_and_shows_entry_titles', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args }); return { ok: responses[name] ?? null }; }),
    on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  render(() => <App />, root);
  await flush();
  const rankingButton = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'));
  expect(rankingButton).toBeDefined(); rankingButton!.click(); await flush();
  expect(root.textContent).toContain('Alpha'); expect(root.textContent).toContain('Beta');
  const left = Array.from(root.querySelectorAll<HTMLButtonElement>('.pair button'))[0];
  expect(left).toBeDefined(); left.click(); await flush();
  expect(calls.find(call => call.name === 'api.prefer')?.args).toMatchObject({ ranking: 'rank:1', a: 'a', b: 'b', choice: 'a', mode: 'draft' });
});
