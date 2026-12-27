/** S643 local notices and prior fallback, owned by design/TECHNICAL.md sections 6 and 10. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });
const frame = { title: 'Board', criterion: 'Priority', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const standing = (subject: string) => ({ subject, title: subject === 'a' ? 'Alpha' : 'Beta',
  'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null,
  'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely',
  'low-milli': 0, 'high-milli': 1000, places: [] });

test('s643_1_ac2_f_rnk_4_lost_prior_grant_shows_one_fallback_and_keeps_ladder', async () => {
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.view-version') return { ok: { mark: 'lost-tier', 'unreadable-kinds': ['local/ranking#ranking.tier'] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'a' ? 'Alpha' : 'Beta', body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    if (name === 'api.choose-prior') return { err: 'not_granted' };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.querySelectorAll('.standings [data-ladder-subject]')).toHaveLength(2);
  const notice = root.querySelector('label .notice');
  expect(notice?.textContent).toContain('Using no prior');
  expect(notice?.querySelector('a')?.href).toContain('attitudes.localhost');
  const select = root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')!;
  select.value = 'tiers'; select.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(root.querySelector('label [role="alert"]')?.textContent).toContain('Approve ranking access');
  expect(root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')?.value).toBe('none');
  expect(root.querySelectorAll('.standings [data-ladder-subject]')).toHaveLength(2);
});

test('s643_2_ac1_ac3_f_api_1_saved_prior_failed_view_has_one_local_notice_without_stale_status', async () => {
  let saved = false;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.chosen-prior') return { ok: 'stated' };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'a' ? 'Alpha' : 'Beta', body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.entry-inspections') return saved ? { err: 'storage_failed' } : { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    if (name === 'api.prior-as') { saved = true; return { ok: 'prior:1' }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const input = root.querySelector<HTMLInputElement>('.prior-row input[type=number]')!;
  input.value = '731'; input.dispatchEvent(new Event('input', { bubbles: true }));
  root.querySelector<HTMLButtonElement>('.prior-row button')!.click(); await flush();
  expect(root.querySelector('.prior-row [role="status"]')?.textContent).toContain('Saved; the view could not refresh.');
  expect(root.querySelector('.prior-row [role="status"]')?.closest('.prior-row')?.querySelector('.hint')).toBeNull();
  expect(root.querySelector('main > [role="alert"]')).toBeNull();
});

test('s643_2_ac3_f_api_1_background_storage_failure_uses_readable_view_notice', async () => {
  let changed: ((event: { type: string }) => void) | undefined;
  let fail = false;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'a' ? 'Alpha' : 'Beta', body: '', included: true })) };
    if (name === 'api.standings') return fail ? { err: 'storage_failed' } : { ok: ['a', 'b'].map(standing) };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  fail = true; changed?.({ type: 'changed' }); await flush();
  expect(root.querySelector('main > [role="alert"]')?.textContent).toContain('The view could not refresh.');
});
