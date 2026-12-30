/** S301 r3 red: one click on the ladder or a voice must not show another author's choice on the card's pair (F-WRK-3, design/TECHNICAL.md section 6). */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'Films', criterion: 'Which film is better made?', open: true, 'top-k': 5,
  'comparer-profiles': ['careful'], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const careful = 'agent:local/ranking/comparer-careful/careful';
const standing = (subject: string, title: string, place: number) => ({ subject, title, 'strength-milli': 500, 'score-milli': 600,
  comparisons: 1, split: false, certainty: 'likely', 'fused-milli': 640, 'tier-label': '', 'prior-milli': null, 'low-milli': 500,
  'high-milli': 780, places: [{ voice: careful, place, tier: '' }] });
const agentChoice = { id: 'preference:9', author: 'self', voice: careful, subject: 'pair:1', value: [97], basis: 'opinion',
  state: 'stated', source: 'session:mock-6', seq: 9 };
const responses: Record<string, unknown> = {
  'api.list': [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }],
  'api.entry-inspections': [{ entry: 'a', rows: [] }, { entry: 'b', rows: [] }], 'api.entries': [{ subject: 'a', title: 'Roma', body: '', included: true }, { subject: 'b', title: 'The Martian', body: '', included: true }],
  'api.order': [], 'api.top': [], 'api.own': [], 'api.pending-drafts': [], 'api.chosen-prior': 'none',
  'api.next-pairs': [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }],
  'api.standings': [standing('a', 'Roma', 1), standing('b', 'The Martian', 2)],
  'api.inspect': [agentChoice], 'api.role-voice': careful,
};
const disposers: (() => void)[] = [];
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; vi.restoreAllMocks(); });
async function mount() {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string) => ({ ok: responses[name] ?? null })), on: vi.fn() } });
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: false }) });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(b => b.textContent?.includes('Films'))!.click(); await flush();
  expect(root.querySelector('.compare')!.textContent).toContain('Roma');
  expect(root.querySelector('.compare')!.textContent).toContain('The Martian');
  return root;
}

test('regress_S301_ladder_row_hides_other_authors_choice_on_card_pair', async () => {
  const root = await mount();
  root.querySelector<HTMLElement>('[data-ladder-subject="a"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await flush();
  const detail = root.querySelector('[data-ladder-subject="a"] .ladder-detail')!;
  expect(detail.textContent).toContain('Preferences behind this place');
  expect(detail.textContent).not.toContain('session:mock-6');
});

test('regress_S301_voice_inspection_hides_other_authors_choice_on_card_pair', async () => {
  const root = await mount();
  Array.from(root.querySelectorAll('button')).find(b => b.textContent === 'comparer-careful')!.click(); await flush();
  expect(root.textContent).not.toContain('session:mock-6');
});
