/** Red (S284 outcomes 2, 3): a demo refusal names the demo space and shows what that space already holds (TECHNICAL 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'Rank fifteen films', criterion: 'Which film is better made?', open: true, 'top-k': 5,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const disposers: (() => void)[] = [];
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; });

const mount = async (code: string) => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: Record<string, unknown>) => {
      if (name === 'api.run-demo') return { err: code };
      // Another C3 caller already ran the demo here: its ranking is in the space.
      if (name === 'api.list' && args.space === 'ranking-films-demo') return { ok: [{ id: 'local/ranking#subject.ranking:other', space: 'ranking-films-demo', creator: 'self', frame, entries: 15 }] };
      return { ok: [] };
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  await flush();
  return root;
};

test('regress_S284_live_space_shows_existing_demo', async () => {
  const root = await mount('live_attitudes_present');
  expect(root.querySelector<HTMLInputElement>('.toolbar input')!.value).toBe('ranking-films-demo');
  expect(root.textContent).toContain('15 entries');
});

test.each(['not_granted', 'role_disabled', 'live_attitudes_present'])('regress_S284_refusal_names_demo_space %s', async code => {
  const root = await mount(code);
  expect(root.querySelector('[role=alert]')!.textContent).toContain('ranking-films-demo');
});
