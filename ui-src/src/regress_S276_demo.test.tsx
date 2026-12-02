/** Red (S276-4, #9 P2.6): the demo runs in its own space, writes only to the demo ranking and records a well-formed cassette (TECHNICAL 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'Rank fifteen films', criterion: 'Which film is better made?', open: true, 'top-k': 5,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
const disposers: (() => void)[] = [];
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; });

test('regress_s276_demo_space_target_and_cassette_form', async () => {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const entries: { subject: string; title: string; body: string; included: boolean }[] = [];
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      if (name === 'api.list') return { ok: entries.length ? [{ id: 'rank:demo', space: 'ranking-films-demo', creator: 'self', frame, entries: entries.length }] : [] };
      if (name === 'api.open-ranking') return { ok: 'rank:demo' };
      if (name === 'api.create-entry') {
        entries.push({ subject: `film:${entries.length + 1}`, title: args.title as string, body: '', included: true });
        return { ok: `film:${entries.length}` };
      }
      if (name === 'api.entries') return { ok: entries };
      if (name === 'api.next-pairs') return { ok: [{ id: 'pair:demo', a: 'film:1', b: 'film:2', need: 'cover', reason: '', priority: 1 }] };
      return { ok: [] };
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  for (let i = 0; i < 30 && entries.length < 15; i++) await flush();
  await flush();
  expect(calls.find(call => call.name === 'api.open-ranking')!.args.space).toBe('ranking-films-demo');
  const creates = calls.filter(call => call.name === 'api.create-entry');
  expect(creates).toHaveLength(15);
  for (const create of creates) expect(create.args.ranking).toBe('rank:demo');
  const cassette = JSON.parse(root.querySelector<HTMLTextAreaElement>('textarea.cassette')!.value);
  expect(cassette.space).toBe('ranking-films-demo');
  expect(cassette.identity).toBe('local/ranking');
  expect(cassette.role).toBe('comparer-careful');
  expect(cassette.profile).toBe('careful');
  expect(cassette.subject.kind).toBe('local/ranking#subject.pair');
  expect(Array.isArray(cassette.answer)).toBe(true);
  expect(cassette.answer.length).toBeGreaterThan(0);
  for (const byte of cassette.answer) expect(Number.isInteger(byte) && byte >= 0 && byte <= 255).toBe(true);
});
