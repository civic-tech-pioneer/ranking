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
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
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
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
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
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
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

test('s643_r1_f1_6_agent_pin_does_not_mark_the_persons_ladder', async () => {
  const agentPin = { id: 'pin:agent', author: 'agent:one', voice: 'agent:one', subject: 'a', value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 1 };
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: 'agent-pin', 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.entry-inspections') return { ok: [{ entry: 'a', rows: [agentPin] }, { entry: 'b', rows: [] }] };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.querySelector('[data-ladder-subject="a"] .pin-mark')?.classList.contains('pin-mark-hidden')).toBe(true);
  expect(root.querySelector('[data-ladder-subject="a"] .pin-action')?.textContent).toBe('Pin');
});

test('s643_r1_f1_4_f1_9_stored_pin_keeps_focus_state_and_mark_when_view_fails', async () => {
  let release: (() => void) | undefined;
  let saved = false;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: saved ? 'saved' : 'before', 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.entry-inspections') return saved ? { err: 'storage_failed' } : { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    if (name === 'api.pin-as') { await new Promise<void>(resolve => { release = resolve; }); saved = true; return { ok: 'pin:1' }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const button = root.querySelector<HTMLButtonElement>('.pin-action')!;
  button.focus(); button.click(); await flush();
  expect(button.hasAttribute('disabled')).toBe(false);
  expect(button.getAttribute('aria-disabled')).toBe('true');
  expect(button.getAttribute('aria-label')).toContain('Saving pin');
  expect(document.activeElement).toBe(button);
  release!(); await flush();
  expect(document.activeElement).toBe(button);
  expect(button.textContent).toBe('Unpin');
  expect(button.closest('li')?.querySelector('.pin-mark')?.classList.contains('pin-mark-hidden')).toBe(false);
  expect(button.closest('li')?.querySelector('[role="status"]')?.textContent).toContain('Saved; the view could not refresh.');
});

test.each([
  ['not_declared', true],
  ['TypeError: Failed to fetch', false],
] as const)('s643_r1_p1_1_p1_2_pin_refusal_%s_has_safe_text_and_only_grant_link_when_needed', async (reason, link) => {
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: '1', 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    if (name === 'api.pin-as') return { err: reason };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const button = root.querySelector<HTMLButtonElement>('.pin-action')!;
  button.focus(); button.click(); await flush();
  expect(document.activeElement).toBe(button);
  const alert = root.querySelector<HTMLElement>('.standings [role="alert"]')!;
  expect(alert.textContent?.trim().startsWith('Not saved:')).toBe(true);
  expect(!!alert.querySelector('a')).toBe(link);
  if (!link) expect(alert.textContent).not.toContain('TypeError');
});

test('s643_r2_p2_5_saved_prior_choice_stays_selected_when_its_view_fails', async () => {
  let saved = false;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: saved ? '2' : '1', 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: saved ? 'tiers' : 'none' };
    if (name === 'api.entry-inspections') return saved ? { err: 'storage_failed' } : { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    if (name === 'api.choose-prior') { saved = true; return { ok: null }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const select = root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')!;
  select.value = 'tiers'; select.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(select.value).toBe('tiers');
  expect(select.closest('label')?.textContent).toContain('Saved; the view could not refresh.');
});

test('s643_r2_p2_1_pin_shows_stored_state_while_its_view_is_loading', async () => {
  let saved = false;
  let releaseRead: (() => void) | undefined;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: saved ? '2' : '1', 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.entry-inspections') {
      if (saved) await new Promise<void>(resolve => { releaseRead = resolve; });
      return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    }
    if (name === 'api.pin-as') { saved = true; return { ok: 'pin:1' }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const button = root.querySelector<HTMLButtonElement>('.pin-action')!;
  button.click(); await flush();
  expect(releaseRead).toBeDefined();
  expect(button.textContent).toBe('Unpin');
  expect(button.closest('li')?.querySelector('[role="status"]')?.textContent).toContain('Counted.');
  releaseRead!(); await flush();
});

test('s643_r2_p2_6_failed_after_read_mark_keeps_lost_prior_fallback', async () => {
  let callsToMark = 0;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') {
      callsToMark++;
      return callsToMark === 5 ? { err: 'storage_failed' } : { ok: { mark: callsToMark >= 3 ? '2' : '1', 'unreadable-kinds': ['local/ranking#ranking.tier'] } };
    }
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')?.value).toBe('none');
  changed?.({ type: 'changed' }); await flush();
  expect(callsToMark).toBeGreaterThanOrEqual(5);
  expect(root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')?.value).toBe('none');
  expect(root.querySelector('label .notice')?.textContent).toContain('Using no prior');
});

test('s643_r1_p1_8_stored_tier_with_failed_view_labels_previous_placement', async () => {
  let saved = false;
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: saved ? '2' : '1', 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.entry-inspections') return saved ? { err: 'storage_failed' } : { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    if (name === 'api.tier-as') { saved = true; return { ok: 'tier:1' }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  root.querySelector<HTMLButtonElement>('.tier-board button')!.click(); await flush();
  const chip = root.querySelector<HTMLElement>('.tier-chip.stale-status')!;
  expect(chip.textContent).toContain('previous placement');
  expect(chip.querySelector('[role="status"]')?.textContent).toContain('Saved; the view could not refresh.');
});
