/** Red (S271 r3, F3.1): every F-ORD-2 figure of a ladder row reads on its own; no cell wraps into the place column (TECHNICAL 6). */
// @vitest-environment jsdom
/// <reference types="vite/client" />
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
import css from './styles.css?raw';

const frame = { title: 'Films', criterion: 'Better made?', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const standing = { subject: 'a', title: 'Heat', 'fused-milli': 951, 'tier-label': 'S', 'strength-milli': 5063,
  'prior-milli': 1000, 'prior-label': 'S', 'prior-source': 'tiers', comparisons: 3, split: true, certainty: 'likely',
  'low-milli': 758, 'high-milli': 997, places: [{ voice: 'self', place: 1, tier: 'S' }] };
const responses: Record<string, unknown> = {
  'api.list': [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 1 }],
  'api.entry-inspections': [{ entry: 'a', rows: [] }, { entry: 'b', rows: [] }], 'api.entries': [{ subject: 'a', title: 'Heat', body: '', included: true }], 'api.order': [], 'api.top': [],
  'api.own': [], 'api.next-pairs': [], 'api.pending-drafts': [], 'api.standings': [standing], 'api.chosen-prior': 'tiers',
};
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
const disposers: (() => void)[] = [];
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; });

/** The number of tracks a `grid-template-columns` value declares. */
const tracks = (template: string) => (template.match(/repeat\(\d+,[^)]*\)|minmax\([^)]*\)|\S+/g) ?? [])
  .reduce((n, part) => n + Number(/^repeat\((\d+),/.exec(part)?.[1] ?? 1), 0);

test('regress_S271_standing_cells_fit_grid', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string) => ({ ok: responses[name] ?? null })), on: vi.fn() } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Films'))!.click(); await flush();
  const row = root.querySelector('.standings li')!;
  const template = /\.standings li \{ grid-template-columns: ([^;]+);/.exec(css)?.[1] ?? '';
  const cells = Array.from(row.children).filter(cell => !cell.classList.contains('places'));
  // More cells than tracks wrap a figure into the 2rem place column, where it overlaps its neighbour.
  expect(cells.length, `${cells.length} cells in a ${tracks(template)}-column grid`).toBeLessThanOrEqual(tracks(template));
  // Each figure is its own item of a wrapping row, kept on one line.
  const figures = Array.from(row.querySelectorAll('.figures > *')).map(cell => cell.textContent);
  expect(figures).toEqual(['0.951', 'S', 'strength 5.063', 'prior 1.000', '3 comparisons', '0.758 to 0.997', 'likely', 'Split']);
  expect(css).toMatch(/\.standings \.figures \{[^}]*flex-wrap: wrap/);
  expect(css).toMatch(/\.standings \.figures > \* \{[^}]*white-space: nowrap/);
});
