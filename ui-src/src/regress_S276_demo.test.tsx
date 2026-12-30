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

test('s284_demo_calls_shared_c3_operation', async () => {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      if (name === 'api.run-demo') return { ok: 'local/ranking#subject.ranking:demo' };
      if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:demo', space: 'ranking-films-demo', creator: 'self', frame, entries: 15 }] };
      return { ok: [] };
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  await flush(); await flush();
  expect(calls.find(call => call.name === 'api.run-demo')?.args).toEqual({ space: 'ranking-films-demo' });
  expect(calls.some(call => call.name === 'api.open-attitudes')).toBe(false);
});
