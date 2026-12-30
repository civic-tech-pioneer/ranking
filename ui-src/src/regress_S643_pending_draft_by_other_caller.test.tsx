/** S643 outcome 2: a draft made by someone else is shown although order and list are unchanged, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
const flush = async () => { for (let i = 0; i < 16; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });
test('regress_S643_pending_draft_by_other_caller', async () => {
  const frame = { title: 'Board', criterion: 'Priority', open: true, 'top-k': 2, 'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  let drafts: unknown[] = [];
  let changed: ((event: { type: string }) => void) | undefined;
  const row = (subject: string) => ({ subject, title: subject, 'fused-milli': null, 'tier-label': '', 'strength-milli': null, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0, split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] });
  const call = async (name: string) => {
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.order-version') return { ok: 1 };
    if (name === 'api.view-version') return { ok: { mark: String(drafts.length), 'unreadable-kinds': [] } };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(row) };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.pending-drafts') return { ok: drafts };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    return { ok: [] };
  };
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  expect(root.textContent).not.toContain('Pending drafts');
  drafts = [{ id: 'a:9', author: 'self', voice: 'self', subject: 'pair:1', value: [97], basis: 'opinion', state: 'draft', source: 'other tab', seq: 9 }];
  changed?.({ type: 'changed' }); await flush();
  expect(root.textContent).toContain('Pending drafts');
});
