/** S634 changed-event and editor regressions, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = () => ({ title: 'What next?', criterion: 'More useful', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false });
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; });

async function mount(optionalReadsFail = false, retractMissing = false, stated = false, otherPin = false) {
  let saved = frame();
  let resolveAnswer: (() => void) | undefined;
  let resolveFrame: (() => void) | undefined;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, args: any) => {
    if (name === 'api.list') return { ok: [{ id: 'rank:1', space: 'default', creator: 'self', frame: saved, entries: 2 }] };
    if (name === 'api.entries') return { ok: [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }] };
    if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
    if (name === 'api.chosen-prior') return { ok: stated ? 'stated' : 'none' };
    if (name === 'api.standings' && stated) return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'a' ? 'Alpha' : 'Beta', 'fused-milli': null,
      'tier-label': '', 'strength-milli': null, 'prior-milli': null, 'prior-label': '', 'prior-source': '', comparisons: 0,
      split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] })) };
    if (name === 'api.agent-voices') return optionalReadsFail ? { err: 'not_granted' } : { ok: ['agent:local/ranking/for:local/triage'] };
    if (name === 'api.pinned') return optionalReadsFail ? { err: 'not_granted' } : { ok: otherPin ? ['a'] : [] };
    if (name === 'api.prefer-as') { await new Promise<void>(resolve => { resolveAnswer = resolve; }); return { ok: 'att:1' }; }
    if (name === 'api.retract-as') return retractMissing ? { err: 'statement_missing' } : { ok: null };
    if (name === 'api.set-frame') { await new Promise<void>(resolve => { resolveFrame = () => { saved = args.frame; resolve(); }; }); return { ok: null }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  return { root, calls, changed: () => changed?.({ type: 'changed' }), answer: () => resolveAnswer?.(), saveFrame: () => resolveFrame?.() };
}

test('s634_2_ac2_f_agt_7_counted_note_survives_events_before_and_after_reply', async () => {
  const app = await mount();
  app.root.querySelector<HTMLButtonElement>('.compare .pair button')!.click();
  await flush(); app.changed(); await flush();
  app.answer(); await flush(); app.changed(); await flush();
  expect(app.root.querySelector('.compare .notice')?.textContent).toContain('Counted.');
  expect(app.root.querySelector('.compare .notice button')?.textContent).toBe('Retract');
  expect(app.root.querySelector('main > .notice')).toBeNull();
});

test('s634_2_ac4_f_app_k2_typed_top_survives_refresh_and_action_reply', async () => {
  const app = await mount();
  const top = app.root.querySelector<HTMLInputElement>('label:has(input[type="number"]) input')!;
  top.value = '7'; top.dispatchEvent(new Event('input', { bubbles: true }));
  app.changed(); await flush();
  expect(top.value).toBe('7');
  app.root.querySelector<HTMLButtonElement>('.card .actions button')!.click(); await flush();
  top.value = '8'; top.dispatchEvent(new Event('input', { bubbles: true }));
  app.changed(); await flush(); app.saveFrame(); await flush();
  expect(top.value).toBe('8');
});

test('s634_2_ac4_f_app_k3_typed_prior_number_survives_changed_refresh', async () => {
  const app = await mount(false, false, true);
  const input = app.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
  input.value = '725'; input.dispatchEvent(new Event('input', { bubbles: true }));
  app.changed(); await flush();
  expect(app.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')?.value).toBe('725');
});

test('s634_2_ac2_f_agt_7_missing_retraction_is_explained_beside_pair', async () => {
  const app = await mount(false, true);
  app.root.querySelector<HTMLButtonElement>('.compare .pair button')!.click(); await flush();
  app.answer(); await flush();
  app.root.querySelector<HTMLButtonElement>('.compare .notice button')!.click(); await flush();
  expect(app.root.querySelector('.compare .notice')?.textContent).toContain('That statement is no longer there.');
});

test('s634_2_ac1_f_agt_4_only_observed_mod_agent_is_offered', async () => {
  const app = await mount();
  expect(app.root.querySelector('.mod-agent-voices')?.textContent).toContain('local/triage, agent');
  expect(app.root.querySelectorAll('.mod-agent-voices .agent')).toHaveLength(1);
  const [judge, mute] = Array.from(app.root.querySelectorAll<HTMLButtonElement>('.mod-agent-voices .agent button'));
  expect(judge.textContent).toBe('Judge');
  expect(judge.getAttribute('aria-pressed')).toBe('false');
  expect(mute.textContent).toBe('Mute');
  expect(mute.getAttribute('aria-pressed')).toBe('false');
  judge.click(); await flush(); app.saveFrame(); await flush();
  expect(app.calls.mock.calls.find(call => call[0] === 'api.set-frame')?.[1].frame['judge-voices']).toEqual(['agent:local/ranking/for:local/triage']);
  expect(judge.textContent).toBe('Judge');
  expect(judge.getAttribute('aria-pressed')).toBe('true');
  judge.click(); await flush(); app.saveFrame(); await flush();
  expect(judge.textContent).toBe('Judge');
  expect(judge.getAttribute('aria-pressed')).toBe('false');
  mute.click(); await flush(); app.saveFrame(); await flush();
  expect(mute.textContent).toBe('Mute');
  expect(mute.getAttribute('aria-pressed')).toBe('true');
});

test('s634_2_ac3_f_shw_k1_optional_pin_and_voice_reads_do_not_hide_comparison', async () => {
  const app = await mount(true);
  expect(app.root.querySelector('.compare .pair button')).not.toBeNull();
  expect(app.root.querySelectorAll('.mod-agent-voices .agent')).toHaveLength(0);
});

test('regress_S634_another_person_pin_does_not_flip_own_pin_action', async () => {
  const app = await mount(false, false, true, true);
  const button = app.root.querySelector<HTMLButtonElement>('.pin-action[aria-label="Pin Alpha"]');
  expect(button).not.toBeNull();
  button!.click(); await flush();
  expect(app.calls.mock.calls.find(call => call[0] === 'api.pin-as')?.[1]).toMatchObject({ subject: 'a', pinned: true });
});
