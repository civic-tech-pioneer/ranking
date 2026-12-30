/** Installed identity behavior in the ranking page, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { boundDemoCassette, rankingOwner } from './App';

const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
afterEach(() => { document.body.innerHTML = ''; });

test('ac3_s650_cassette_binds_only_its_owned_fields', () => {
  const bound = boundDemoCassette('publisher/ranking#subject.pair:42');
  expect(bound.identity).toBe('publisher/ranking');
  expect(bound.subject.kind).toBe('publisher/ranking#subject.pair');
  expect(bound.answer).toEqual([101, 113, 117, 97, 108]);
  expect(bound.mock_answer).toEqual([{ type: 'text', text: '[101,113,117,97,108]' }]);
  expect(boundDemoCassette('local/ranking#subject.pair:42').identity).toBe('local/ranking');
  expect(() => boundDemoCassette('pair:42')).toThrow('invalid_demo_pair');
});

test('ac1_s650_publisher_page_uses_returned_role_voice', async () => {
  const id = 'publisher/ranking#subject.ranking:1';
  const frame = { title: 'What next?', criterion: 'Useful now', open: true, 'top-k': 5,
    'comparer-profiles': ['careful', 'fast'], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const ownedVoice = 'agent:publisher/ranking/comparer-careful/careful';
  const otherVoice = 'agent:other/ranking/for:local/triage';
  const modVoice = 'agent:publisher/ranking/for:local/triage';
  const prior = { id: 'a1', author: 'self', voice: 'self', subject: 'publisher/ranking#subject.item:2',
    value: Array.from(new TextEncoder().encode(JSON.stringify({ per_mille: 800, label: 'now' }))),
    basis: 'opinion', state: 'stated', source: 'ranking page', seq: 1 };
  const called = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id, space: 'default', creator: 'self', frame, entries: 0 }] };
    if (name === 'api.role-voice') return { ok: ownedVoice };
    if (name === 'api.chosen-prior') return { ok: 'stated' };
    if (name === 'api.entries') return { ok: [{ subject: prior.subject, title: 'Crossings', body: '', included: true }] };
    if (name === 'api.entry-inspections') return { ok: [{ entry: prior.subject, rows: [prior] }] };
    if (name === 'api.inspect') return { ok: [prior] };
    if (name === 'api.agent-voices') return { ok: [otherVoice, modVoice] };
    if (name === 'api.run-demo') return { err: 'live_attitudes_present' };
    if (name === 'api.demo-pair') return { ok: 'publisher/ranking#subject.pair:9' };
    if (name === 'api.view-version') return { ok: { mark: '1', 'unreadable-kinds': [] } };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: called, on: vi.fn() } });
  const root = document.createElement('div'); document.body.append(root);
  const dispose = render(() => <App />, root);
  await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click();
  await flush(); await flush();
  expect(rankingOwner(id)).toBe('publisher/ranking');
  expect(Array.from(root.querySelectorAll('section.card')).find(card => card.querySelector('h2')?.textContent === 'Agents')?.textContent).toContain('comparer-careful');
  expect(called).toHaveBeenCalledWith('api.role-voice', { ranking: id, role: 'comparer-careful', profile: 'careful' });
  // The publisher page presents the installed voice, kind, filter, and cassette owner.
  const inspectCard = Array.from(root.querySelectorAll('section.card')).find(card => card.querySelector('h2')?.textContent === 'Inspect a voice')!;
  expect(inspectCard.querySelector('.quiet')?.textContent).toBe('comparer-careful');
  inspectCard.querySelector<HTMLButtonElement>('button')!.click();
  await flush(); await flush();
  expect(root.querySelector<HTMLAnchorElement>('.retract-link')?.href).toContain('kind=publisher%2Franking%23ranking.prior');
  expect(root.querySelector('.mod-agent-voices')?.textContent).toContain('local/triage');
  expect(root.querySelectorAll('.mod-agent-voices .agent')).toHaveLength(1);
  root.querySelector<HTMLButtonElement>('.toolbar button:nth-of-type(2)')!.click();
  await flush(); await flush();
  const cassette = root.querySelector<HTMLAnchorElement>('a[download="demo-cassette.json"]')!;
  expect(JSON.parse(decodeURIComponent(cassette.href.split(',')[1])).identity).toBe('publisher/ranking');
  dispose();
});

test('one refused role voice does not stall the board or show an empty role', async () => {
  const id = 'publisher/ranking#subject.ranking:1';
  const frame = { title: 'Board', criterion: 'Useful now', open: true, 'top-k': 2,
    'comparer-profiles': ['careful', 'fast'], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const called = vi.fn(async (name: string, args: { role?: string }) => {
    if (name === 'api.list') return { ok: [{ id, space: 'default', creator: 'self', frame, entries: 1 }] };
    if (name === 'api.role-voice') return args.role === 'fast' || args.role === 'comparer-fast'
      ? { err: 'role_not_in_frame' } : { ok: 'agent:publisher/ranking/comparer-careful/careful' };
    if (name === 'api.entries') return { ok: [{ subject: 'publisher/ranking#subject.item:1', title: 'Ready entry', body: '', included: true }] };
    if (name === 'api.chosen-prior') return { ok: 'none' };
    if (name === 'api.view-version') return { ok: { mark: '1', 'unreadable-kinds': [] } };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: called, on: vi.fn() } });
  const root = document.createElement('div'); document.body.append(root);
  const dispose = render(() => <App />, root);
  await flush(); root.querySelector<HTMLButtonElement>('.sidebar button')!.click();
  await flush(); await flush();
  expect(root.textContent).toContain('Ready entry');
  const agentsCard = Array.from(root.querySelectorAll('section.card')).find(card => card.querySelector('h2')?.textContent === 'Agents')!;
  expect(agentsCard.querySelectorAll('.agent')).toHaveLength(1);
  expect(agentsCard.querySelectorAll('button')).toHaveLength(1);
  const inspectCard = Array.from(root.querySelectorAll('section.card')).find(card => card.querySelector('h2')?.textContent === 'Inspect a voice')!;
  expect(inspectCard.querySelectorAll('button')).toHaveLength(2);
  expect(root.querySelector('[role="alert"]')).toBeNull();
  dispose();
});
