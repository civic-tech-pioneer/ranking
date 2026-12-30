/** Validator probe: a refusal whose read grant is seen missing after the refusal clears once it is back (design/TECHNICAL.md section 6). */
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

test('S644_validator_refusal_clears_when_grant_seen_missing_after_it_is_back', async () => {
  let version = 1; let grant = true; let changed: ((event: { type: string }) => void) | undefined;
  const call = async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 3 }] };
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': grant ? [] : ['local/ranking#ranking.pin'] } };
    if (name === 'api.entries') return { ok: entries };
    if (name === 'api.standings') return { ok: entries.map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pin-as') return grant ? { ok: 'pin:1' } : { err: 'not_granted' };
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  grant = false; // revoked with no event to the page
  root.querySelector<HTMLButtonElement>('[data-ladder-subject="a"] .pin-action')!.click(); await flush();
  const alert = () => root.querySelector('[data-ladder-subject="a"] [role="alert"]');
  expect(alert()?.textContent).toContain('Not saved');
  version++; changed?.({ type: 'changed' }); await flush(); // a later read sees the pin kind unreadable
  expect(alert()?.textContent).toContain('Not saved');
  grant = true; version++; changed?.({ type: 'changed' }); await flush();
  expect(alert()).toBeNull();
});
