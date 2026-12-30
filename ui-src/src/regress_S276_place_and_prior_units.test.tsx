/** S276 polish (#17, #19): a tier without a place reads 'you: B'; the prior reads on the fused scores' 0..1 scale (TECHNICAL 6). */
// @vitest-environment jsdom
/// <reference types="vite/client" />
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'Films', criterion: 'Better made?', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const standing = { subject: 'a', title: 'Heat', 'fused-milli': 951, 'tier-label': 'S', 'strength-milli': 5063,
  'prior-milli': 833, 'prior-label': 'S', 'prior-source': 'tiers', comparisons: 3, split: true, certainty: 'likely',
  'low-milli': 758, 'high-milli': 997, places: [{ voice: 'self', place: 0, tier: 'B' }, { voice: 'agent:x', place: 2, tier: '' }] };
const responses: Record<string, unknown> = {
  'api.list': [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 1 }],
  'api.entry-inspections': [{ entry: 'a', rows: [] }, { entry: 'b', rows: [] }], 'api.entries': [{ subject: 'a', title: 'Heat', body: '', included: true }], 'api.order': [], 'api.top': [],
  'api.own': [], 'api.next-pairs': [], 'api.pending-drafts': [], 'api.standings': [standing], 'api.chosen-prior': 'tiers',
};
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
const disposers: (() => void)[] = [];
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; });

test('regress_S276_place_and_prior_units', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string) => ({ ok: responses[name] ?? null })), on: vi.fn() } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Films'))!.click(); await flush();
  const row = root.querySelector('.standings li')!;
  expect(Array.from(row.querySelectorAll('.places small')).map(cell => cell.textContent)).toEqual(['you: B', 'x: #2']);
  expect(Array.from(row.querySelectorAll('.figures > *')).map(cell => cell.textContent)).toContain('prior 0.833');
});
test('s347_ac3_self_unplaced_chip_is_exact', async () => {
  responses['api.standings'] = [{ ...standing, places: [{ voice: 'self', place: 0, tier: '' }] }];
  try {
    Object.defineProperty(window, 'watane', { configurable: true, value: {
      call: vi.fn(async (name: string) => ({ ok: responses[name] ?? null })), on: vi.fn() } });
    const root = document.createElement('div'); document.body.append(root);
    disposers.push(render(() => <App />, root)); await flush();
    Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Films'))!.click(); await flush();
    expect(Array.from(root.querySelectorAll('.standings .places small'), cell => cell.textContent)).toEqual(['you: unplaced']);
  } finally { responses['api.standings'] = [standing]; }
});
