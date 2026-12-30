/** S504 outcome 2: a failed demo turn still refreshes the seeded ranking when an event refresh failed meanwhile (TECHNICAL 6). */
// @vitest-environment jsdom
import { expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'Rank fifteen films', criterion: 'Which film is better made?', open: true, 'top-k': 5,
  'comparer-profiles': ['careful'], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
const conflict = () => Object.assign(new Error('wording can change'), { code: 'conflict' });

test('regress_S504_demo_turn_failure_refreshes_after_event_refresh_conflict', async () => {
  let handler: ((event: { type: string }) => void) | undefined;
  let finishTurn: ((value: { err: string }) => void) | undefined;
  let conflictOnce = true;
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    on: vi.fn((h: (event: { type: string }) => void) => { handler = h; }),
    call: vi.fn(async (name: string) => {
      if (name === 'api.run-demo') { handler?.({ type: 'changed' }); return { ok: 'local/ranking#subject.ranking:demo' }; }
      if (name === 'api.role-turn') return new Promise(resolve => { finishTurn = resolve; });
      if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:demo', space: 'ranking-films-demo', creator: 'self', frame, entries: 2 }] };
      if (name === 'api.entries') return { ok: [{ subject: 'a', title: 'Arrival', body: '', included: true }, { subject: 'b', title: 'Moonlight', body: '', included: true }] };
      if (name === 'api.next-pairs') {
        if (conflictOnce) { conflictOnce = false; throw conflict(); }
        return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
      }
      if (name === 'api.chosen-prior') return { ok: 'none' };
      return { ok: [] };
    }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  render(() => <App />, root); await flush();
  conflictOnce = true;
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  for (let i = 0; i < 5; i++) await flush();
  finishTurn?.({ err: 'refused' });
  for (let i = 0; i < 10; i++) await flush();
  expect(root.querySelector('[role=alert]')?.textContent).toContain('refused');
  expect(root.querySelector('.pair')?.textContent).toContain('Arrival');
});

test('s504_refresh_retries_an_index_conflict_once_then_reports_it', async () => {
  // F-APP-K1: the host's structured conflict code, not English message text, selects one retry.
  let handler: ((event: { type: string }) => void) | undefined;
  let attempts = 0;
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    on: vi.fn((h: (event: { type: string }) => void) => { handler = h; }),
    call: vi.fn(async (name: string) => {
      if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:demo', space: 'default', creator: 'self', frame, entries: 2 }] };
      if (name === 'api.next-pairs') { attempts++; if (attempts > 3) throw new Error('unbounded conflict retry'); throw conflict(); }
      if (name === 'api.chosen-prior') return { ok: 'none' };
      return { ok: [] };
    }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  render(() => <App />, root); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('Rank fifteen films'))?.click();
  for (let i = 0; i < 5; i++) await flush();
  attempts = 0;
  handler?.({ type: 'changed' });
  for (let i = 0; i < 5; i++) await flush();
  expect(attempts).toBe(2);
  expect(root.querySelector('[role=alert]')?.textContent).toContain('wording can change');
});

test('s504_joined_refresh_retries_a_failure_that_began_before_it', async () => {
  // F-APP-K1: a joined caller queues one follow-up even for a non-conflict failure.
  let handler: ((event: { type: string }) => void) | undefined;
  let failNext = false;
  let finish: ((value: { err: string }) => void) | undefined;
  let attempts = 0;
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    on: vi.fn((h: (event: { type: string }) => void) => { handler = h; }),
    call: vi.fn(async (name: string) => {
      if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:demo', space: 'default', creator: 'self', frame, entries: 2 }] };
      if (name === 'api.entries') return { ok: [{ subject: 'a', title: 'Arrival', body: '', included: true }, { subject: 'b', title: 'Moonlight', body: '', included: true }] };
      if (name === 'api.next-pairs') {
        attempts++;
        if (failNext) { failNext = false; return new Promise(resolve => { finish = resolve; }); }
        return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
      }
      if (name === 'api.chosen-prior') return { ok: 'none' };
      return { ok: [] };
    }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  render(() => <App />, root); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click(); await flush();
  failNext = true; attempts = 0;
  handler?.({ type: 'changed' }); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Show rankings')!.click(); await flush();
  finish?.({ err: 'state_unavailable' });
  for (let i = 0; i < 5; i++) await flush();
  expect(attempts).toBe(2);
  expect(root.querySelector('[role=alert]')?.textContent ?? '').not.toContain('state_unavailable');
  expect(root.querySelector('.pair')?.textContent).toContain('Arrival');
});
