/** S617 user-sim red test: a failing People first refresh must not leave a later lens empty (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
const frame = { title: 'Old books', criterion: 'Better', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 };
const entry = (subject: string) => ({ subject, title: subject === 'item:a' ? 'Alpha' : 'Beta', body: '', included: true });
const standing = (subject: string) => ({ subject, title: entry(subject).title, 'fused-milli': 600, 'tier-label': '',
  'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 2, split: false,
  certainty: 'likely', 'low-milli': 400, 'high-milli': 700, places: [] });
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });
test('regress_S617_quick_lens_switch_back_from_people_first_shows_ladder', async () => {
  const held: Array<() => void> = [];
  const call = async (name: string, args: { lens?: { voices: string[] } }) => {
    const pf = args?.lens?.voices.includes('people-first');
    if (pf && name === 'api.standings') { await new Promise<void>(resolve => held.push(resolve)); return { err: 'not_granted' }; }
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [entry('item:a'), entry('item:b')] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'item:a', rows: [] }, { entry: 'item:b', rows: [] }, { entry: 'item:c', rows: [] }] };
    if (name === 'api.standings') return { ok: [standing('item:a'), standing('item:b')] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (['api.order', 'api.top', 'api.own', 'api.next-pairs', 'api.inspect', 'api.pending-drafts'].includes(name)) return { ok: [] };
    return { ok: null };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => undefined } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  const pick = (value: string) => { voices.value = value; voices.dispatchEvent(new Event('change', { bubbles: true })); };
  expect(root.querySelectorAll('.ladder [data-ladder-subject]').length).toBe(2);
  pick('people-first'); await flush(); pick('both'); pick('people-first'); await flush();
  held.shift()?.(); await flush();
  pick('both'); await flush();
  while (held.length) { held.shift()?.(); await flush(); }
  expect(root.querySelector('[role="alert"]')?.textContent ?? '').toBe('');
  expect(root.querySelectorAll('.ladder [data-ladder-subject]').length).toBe(2);
});
