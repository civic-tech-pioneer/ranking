/** S643 event coverage and local edits, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

test('s643_3_ac1_ac2_ac3_f_api_1_events_around_reply_keep_note_and_typed_numbers_with_one_read', async () => {
  const frame = { title: 'Board', criterion: 'Priority', open: true, 'top-k': 2,
    'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let version = 1;
  let title = 'Alpha';
  let changed: ((event: { type: string }) => void) | undefined;
  let release: (() => void) | undefined;
  const row = (subject: string) => ({ subject, title: subject === 'a' ? title : 'Beta',
    'fused-milli': 500, 'tier-label': '', 'strength-milli': 500, 'prior-milli': null,
    'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: 'likely',
    'low-milli': 0, 'high-milli': 1000, places: [] });
  const calls = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.view-version') return { ok: { mark: String(version), 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'a' ? title : 'Beta', body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(row) };
    if (name === 'api.chosen-prior') return { ok: 'stated' };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    if (name === 'api.pin-as') {
      version++;
      changed?.({ type: 'changed' }); changed?.({ type: 'event' });
      await new Promise<void>(resolve => { release = resolve; });
      return { ok: 'pin:1' };
    }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const top = root.querySelector<HTMLInputElement>('.content input[type=number]')!;
  top.value = '7'; top.dispatchEvent(new Event('input', { bubbles: true }));
  const prior = root.querySelector<HTMLInputElement>('.prior-row input[type=number]')!;
  prior.value = '731'; prior.dispatchEvent(new Event('input', { bubbles: true }));
  calls.mockClear();
  root.querySelector<HTMLButtonElement>('.pin-action')!.click(); await flush();
  expect(root.querySelector<HTMLButtonElement>('.pin-action')?.textContent).toBe('Saving…');
  release!(); await flush();
  changed?.({ type: 'changed' }); changed?.({ type: 'event' }); await flush();
  expect(calls.mock.calls.filter(([name]) => name === 'api.entry-inspections')).toHaveLength(1);
  expect(calls.mock.calls.length).toBeLessThanOrEqual(16);
  expect(root.querySelector('.standings .notice')?.textContent).toContain('Counted.');
  expect(root.querySelector<HTMLInputElement>('.content input[type=number]')?.value).toBe('7');
  expect(root.querySelector<HTMLInputElement>('.prior-row input[type=number]')?.value).toBe('731');
  calls.mockClear();
  root.querySelector<HTMLButtonElement>('.pin-action')!.click(); await flush();
  release!(); await flush();
  changed?.({ type: 'changed' }); await flush();
  expect(calls.mock.calls.filter(([name]) => name === 'api.entry-inspections')).toHaveLength(1);
  title = 'Alpha, changed elsewhere'; version++;
  changed?.({ type: 'changed' }); await flush();
  expect(root.querySelector('.ladder-toggle')?.getAttribute('title')).toBe(title);
  expect(root.querySelector('.standings .notice')?.textContent).toContain('Counted.');
  expect(root.querySelector<HTMLInputElement>('.content input[type=number]')?.value).toBe('7');
  expect(root.querySelector<HTMLInputElement>('.prior-row input[type=number]')?.value).toBe('731');
});
