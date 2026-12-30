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
    'comparer-profiles': ['careful'], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
  const called = vi.fn(async (name: string) => {
    if (name === 'api.list') return { ok: [{ id, space: 'default', creator: 'self', frame, entries: 0 }] };
    if (name === 'api.role-voice') return { ok: 'agent:publisher/ranking/comparer-careful/careful' };
    if (name === 'api.chosen-prior') return { ok: 'none' };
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
  expect(root.querySelector('.agent')?.textContent).toContain('publisher/ranking/comparer-careful/careful');
  expect(called).toHaveBeenCalledWith('api.role-voice', { ranking: id, role: 'comparer-careful', profile: 'careful' });
  dispose();
});
