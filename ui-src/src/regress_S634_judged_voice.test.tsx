/** S634 r1: a judged or muted mod voice whose statements were retracted stays on the page, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });
test('regress_S634_judged_voice_without_statements_can_be_unjudged', async () => {
  const judged = 'agent:local/ranking/for:local/triage';
  let saved = { title: 'What next?', criterion: 'More useful', open: true, 'top-k': 2, 'comparer-profiles': [],
    'judge-profiles': [], 'judge-voices': [judged], 'muted-voices': ['agent:local/ranking/for:local/other'], archived: false };
  const calls = vi.fn(async (name: string, args: any) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame: saved, entries: 2 }] };
    if (name === 'api.entries') return { ok: [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.agent-voices') return { ok: [] }; // both mods' only statements were retracted
    if (name === 'api.set-frame') { saved = args.frame; return { ok: null }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const row = Array.from(root.querySelectorAll('.mod-agent-voices .agent')).find(r => r.textContent?.includes('local/triage'));
  const judge = row?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
  expect(judge?.textContent).toBe('Judge');
  judge!.click(); await flush();
  expect(saved['judge-voices']).toEqual([]);
});
