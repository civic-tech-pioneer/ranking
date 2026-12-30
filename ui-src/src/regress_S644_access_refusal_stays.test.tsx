/** S644 red: a missing-access refusal stays while access is still missing (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const frame = { title: 'Board', criterion: 'More useful', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const entries = ['a', 'b', 'c'].map(subject => ({ subject, title: subject.toUpperCase(), body: '', included: true }));
const standing = (entry: typeof entries[number]) => ({ subject: entry.subject, title: entry.title, 'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely', 'low-milli': 0, 'high-milli': 1000, places: [] });
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

async function mount() {
  let version = 1; let changed: ((event: { type: string }) => void) | undefined;
  const call = async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
    // Reads are all granted; only writes are missing, so no kind is unreadable.
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: entries };
    if (name === 'api.standings') return { ok: entries.map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
    if (['api.prefer-as', 'api.pin-as', 'api.choose-prior'].includes(name)) return { err: 'not_granted' };
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  // Someone else writes on the shown ranking; access is still missing.
  return { root, otherWrite: async () => { version++; changed?.({ type: 'changed' }); await flush(); } };
}

test('regress_S644_comparison_access_refusal_stays_while_access_missing', async () => {
  const app = await mount();
  app.root.querySelector<HTMLButtonElement>('.compare .pair button')!.click(); await flush();
  expect(app.root.querySelector('.compare [role="alert"]')?.textContent).toContain('Not saved');
  await app.otherWrite();
  expect(app.root.querySelector('.compare [role="alert"]')?.textContent).toContain('Not saved');
});

test('regress_S644_pin_write_refusal_stays_while_access_missing', async () => {
  const app = await mount();
  app.root.querySelector<HTMLButtonElement>('[data-ladder-subject="a"] .pin-action')!.click(); await flush();
  expect(app.root.querySelector('[data-ladder-subject="a"] [role="alert"]')?.textContent).toContain('Not saved');
  await app.otherWrite();
  expect(app.root.querySelector('[data-ladder-subject="a"] [role="alert"]')?.textContent).toContain('Not saved');
});

test('regress_S644_prior_choice_access_refusal_stays_while_access_missing', async () => {
  const app = await mount();
  const select = app.root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')!;
  select.value = 'tiers'; select.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(app.root.querySelector('.frame-grid [role="alert"]')?.textContent).toContain('Not saved');
  await app.otherWrite();
  expect(app.root.querySelector('.frame-grid [role="alert"]')?.textContent).toContain('Not saved');
});
