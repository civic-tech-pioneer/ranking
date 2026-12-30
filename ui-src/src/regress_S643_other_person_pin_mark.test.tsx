/** S643 Q1: another person's pin in a shared space keeps its "◆ Pinned" mark; an agent's does not (design/TECHNICAL.md section 6, F-PF-2). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });
test('regress_S643_other_person_pin_mark', async () => {
  const frame = { title: 'Board', criterion: 'Priority', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const ids = ['a', 'b', 'c'];
  const row = (subject: string) => ({ subject, title: subject, 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] });
  const pin = (subject: string, author: string, voice: string) => ({ id: `pin:${subject}`, author, voice, subject, value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 1 });
  const call = async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'shared', creator: 'self', frame, entries: 3 }] };
    if (name === 'api.view-version') return { ok: { mark: '1', 'unreadable-kinds': [] } };
    if (name === 'api.order-version') return { ok: 1 };
    if (name === 'api.entries') return { ok: ids.map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ids.map(row) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pinned') return { ok: ['b'] };
    if (name === 'api.entry-inspections') return { ok: [
      { entry: 'a', rows: [] },
      { entry: 'b', rows: [pin('b', 'key:another-person', 'self')] },
      { entry: 'c', rows: [pin('c', 'agent:local/ranking/for:x', 'agent:local/ranking/for:x')] }] };
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const marked = (subject: string) => !root.querySelector(`[data-ladder-subject="${subject}"] .pin-mark`)?.classList.contains('pin-mark-hidden');
  expect(marked('c')).toBe(false);
  expect(root.querySelector('[data-ladder-subject="b"] .pin-action')?.textContent).toBe('Pin');
  expect(marked('b')).toBe(true);
});
