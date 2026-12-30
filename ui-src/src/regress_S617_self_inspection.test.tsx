/** S617 red test: self inspection names an entry-level pin by its entry (design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'Films', criterion: 'Better', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 1 };
const subject = 'item:roma';
const pin = { id: 'att:27', author: 'self', voice: 'self', subject: 'local/ranking#subject.entry:27',
  value: Array.from(new TextEncoder().encode('in')), basis: 'opinion', state: 'stated', source: 'test', seq: 1 };
const standing = { subject, title: 'Roma', 'fused-milli': 600, 'tier-label': '', 'strength-milli': 500,
  'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false,
  certainty: 'sure', 'low-milli': 400, 'high-milli': 700, places: [] };
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

test('regress_S617_self_inspection_names_pin_entry', async () => {
  const call = async (name: string, args: { target?: string }) => {
    if (name === 'api.list') return { ok: [ranking] };
    if (name === 'api.entries') return { ok: [{ subject, title: 'Roma', body: '', included: true }] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: subject, rows: [pin] }] };
    if (name === 'api.standings') return { ok: [standing] };
    if (name === 'api.inspect') return { ok: args.target === subject || args.target === 'self' ? [pin] : [] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (['api.order', 'api.top', 'api.own', 'api.next-pairs', 'api.pending-drafts'].includes(name)) return { ok: [] };
    return { ok: null };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => undefined } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  const yourPreferences = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Your preferences')!;
  yourPreferences.click(); await flush();
  const inspection = Array.from(root.querySelectorAll('section.card')).find(card => card.querySelector('h2')?.textContent === 'Inspection')!;
  expect(inspection.querySelector('.inspection-subject')?.textContent).toContain('Roma');
  expect(inspection.querySelector('.retract-link')?.getAttribute('aria-label')).toBe('Retract your pin for Roma on Attitudes');
});
