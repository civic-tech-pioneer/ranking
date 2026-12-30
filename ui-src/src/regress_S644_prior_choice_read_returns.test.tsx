/** S644: a refused Prior choice clears after its own tier or prior read returns. */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const frame = { title: 'Board', criterion: 'More useful', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const entries = ['a', 'b'].map(subject => ({ subject, title: subject.toUpperCase(), body: '', included: true }));
const standing = (entry: typeof entries[number]) => ({ subject: entry.subject, title: entry.title, 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] });
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

for (const [choice, kind] of [['tiers', 'tier'], ['stated', 'prior']] as const) test(`S644_prior_choice_${kind}_read_refusal_clears`, async () => {
  let version = 1; let readable = false; let changed: ((event: { type: string }) => void) | undefined;
  const call = async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': readable ? [] : [`local/ranking#ranking.${kind}`] } };
    if (name === 'api.entries') return { ok: entries };
    if (name === 'api.standings') return { ok: entries.map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.choose-prior') return readable ? { ok: null } : { err: 'not_granted' };
    if (name === 'api.entry-inspections') return { ok: entries.map(entry => ({ entry: entry.subject, rows: [] })) };
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const prior = root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')!;
  prior.value = choice; prior.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  const refusal = () => root.querySelector('[role="alert"]');
  expect(refusal()?.textContent).toContain('Approve ranking access');
  readable = true; version++; changed?.({ type: 'changed' }); await flush();
  expect(refusal()).toBeNull();
});
