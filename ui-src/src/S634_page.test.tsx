/** S634 changed-event and editor regressions, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = () => ({ title: 'What next?', criterion: 'More useful', open: true, 'top-k': 2,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false });
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); };
const fakeFrame = () => vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { queueMicrotask(() => callback(0)); return 1; });
const settleFake = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); await vi.advanceTimersByTimeAsync(0); };
let dispose: (() => void) | undefined;
afterEach(() => { vi.restoreAllMocks(); dispose?.(); dispose = undefined; document.body.innerHTML = ''; vi.useRealTimers(); });
const unmount = () => { dispose?.(); dispose = undefined; document.body.innerHTML = ''; };

async function mount(optionalReadsFail = false, retractMissing = false, stated = false, otherPin = false, creator = 'self', tier = false, initialOwnPrior: number | null = null, refuseFrame = false, reviewPin = false, initialVoiceFrame: { 'judge-voices'?: string[]; 'muted-voices'?: string[] } = {}, agentVoiceRead = ['agent:local/ranking/for:local/triage'], frameError = 'not_granted', failRefreshAfterStore = false, holdRefreshAfterStore = false, hidePairAfterAnswer = false) {
  let saved = { ...frame(), ...initialVoiceFrame };
  let ownPriorValue = initialOwnPrior;
  let ownPriorLabel = 'Mine';
  let storedAction = '';
  let pinOwned = false;
  let answered = false;
  let heldRefresh = false;
  let refreshFails = false;
  let releaseRefresh: (() => void) | undefined;
  let resolveAnswer: (() => void) | undefined;
  let resolveFrame: (() => void) | undefined;
  let changed: ((event: { type: string }) => void) | undefined;
  const calls = vi.fn(async (name: string, args: any) => {
    if (name === 'api.list') { if (storedAction && holdRefreshAfterStore && !heldRefresh) { heldRefresh = true; await new Promise<void>(resolve => { releaseRefresh = resolve; }); } return refreshFails ? { err: 'storage_failed' } : { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator, frame: saved, entries: 2 }] }; }
    if (name === 'api.entries') return { ok: [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }] };
    if (name === 'api.next-pairs') return { ok: hidePairAfterAnswer && answered ? [] : [{ id: 'pair:1', a: 'a', b: 'b', need: reviewPin ? 'review' : 'cover', reason: reviewPin ? 'pin' : '', priority: 1 }] };
    if (name === 'api.chosen-prior') return { ok: tier ? 'tiers' : stated ? 'stated' : 'none' };
    if (name === 'api.standings' && (stated || tier)) return { ok: ['a', 'b'].map(subject => ({ subject, title: subject === 'a' ? 'Alpha' : 'Beta', 'fused-milli': null,
      'tier-label': '', 'strength-milli': null, 'prior-milli': stated ? 400 : null, 'prior-label': stated ? 'Other' : '', 'prior-source': '', comparisons: 0,
      split: false, certainty: '', 'low-milli': 0, 'high-milli': 0, places: [] })) };
    if (name === 'api.entry-inspections') {
      const row = ownPriorValue !== null ? { id: 'prior:own', author: 'self', voice: 'self', subject: 'a', value: Array.from(new TextEncoder().encode(JSON.stringify({ per_mille: ownPriorValue, label: ownPriorLabel }))), basis: 'opinion', state: 'stated', source: 'test', seq: 1 }
        : storedAction === 'tier' ? { id: 'tier:own', author: 'self', voice: 'self', subject: 'a', value: [83], basis: 'opinion', state: 'stated', source: 'test', seq: 1 }
          : pinOwned ? { id: 'pin:own', author: 'self', voice: 'self', subject: 'a', value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 1 } : null;
      const other = otherPin && !row ? { id: 'pin:other', author: 'other', voice: 'self', subject: 'a', value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 1 } : null;
      return { ok: [{ entry: 'a', rows: row ? [row] : other ? [other] : [] }, { entry: 'b', rows: [] }] };
    }
    if (name === 'api.inspect' && args.target === 'a' && ownPriorValue !== null) return { ok: [{ id: 'prior:own', author: 'self', voice: 'self', subject: 'a',
      value: Array.from(new TextEncoder().encode(JSON.stringify({ per_mille: ownPriorValue, label: ownPriorLabel }))), basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] };
    if (name === 'api.inspect' && args.target === 'a' && storedAction === 'tier') return { ok: [{ id: 'tier:own', author: 'self', voice: 'self', subject: 'a', value: [83], basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] };
    if (name === 'api.inspect' && args.target === 'a' && pinOwned) return { ok: [{ id: 'pin:own', author: 'self', voice: 'self', subject: 'a', value: [105, 110], basis: 'opinion', state: 'stated', source: 'test', seq: 1 }] };
    if (name === 'api.agent-voices') return optionalReadsFail ? { err: 'not_granted' } : { ok: agentVoiceRead };
    if (name === 'api.pinned') return optionalReadsFail ? { err: 'not_granted' } : { ok: otherPin ? ['a'] : [] };
    if (name === 'api.prefer-as') { await new Promise<void>(resolve => { resolveAnswer = () => { answered = true; resolve(); }; }); return { ok: 'att:1' }; }
    if (name === 'api.tier-as' || name === 'api.prior-as') { storedAction = name === 'api.tier-as' ? 'tier' : 'prior'; if (storedAction === 'prior') { ownPriorValue = args['per-mille']; ownPriorLabel = args.label; } refreshFails = failRefreshAfterStore; return { ok: 'att:1' }; }
    if (name === 'api.pin-as') { pinOwned = args.pinned; return { ok: 'pin:1' }; }
    if (name === 'api.retract-as') return retractMissing ? { err: 'statement_missing' } : { ok: null };
    if (name === 'api.set-frame') { if (refuseFrame) return { err: frameError }; await new Promise<void>(resolve => { resolveFrame = () => { saved = args.frame; resolve(); }; }); return { ok: null }; }
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: (handler: typeof changed) => { changed = handler; } } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  return { root, calls, changed: () => changed?.({ type: 'changed' }), releaseRefresh: () => { const present = !!releaseRefresh; releaseRefresh?.(); return present; }, recover: () => { refreshFails = false; changed?.({ type: 'changed' }); }, answer: () => resolveAnswer?.(), saveFrame: () => resolveFrame?.(), setOwnPrior: (value: number | null, label = 'Mine') => { ownPriorValue = value; ownPriorLabel = label; }, changeMutedVoices: (voices: string[]) => { saved = { ...saved, 'muted-voices': voices } as typeof saved; changed?.({ type: 'changed' }); } };
}

test('s634_2_ac2_f_agt_7_counted_note_survives_events_before_and_after_reply', async () => {
  const app = await mount();
  const choice = app.root.querySelector<HTMLButtonElement>('.compare .pair button')!;
  choice.focus(); choice.click();
  expect(document.activeElement).toBe(choice);
  expect(choice.getAttribute('aria-disabled')).toBe('true');
  await flush(); app.changed(); await flush();
  app.answer(); await flush(); app.changed(); await flush();
  expect(app.root.querySelector('.compare .notice')?.textContent).toContain('Counted: Alpha over Beta.');
  expect(app.root.querySelector('.compare .notice button')?.textContent).toBe('Retract');
  expect(app.root.querySelector('.compare .notice button')?.getAttribute('aria-label')).toContain('Alpha and Beta');
  expect(app.root.querySelector('main > .notice')).toBeNull();
});

test.each(['before', 'after', 'split'] as const)('s635_3_ac3_f_api_1_%s_multi_event_action_keeps_note_and_typed_top', async ordering => {
  const app = await mount();
  const top = app.root.querySelector<HTMLInputElement>('label:has(input[type="number"]) input')!;
  top.value = '7'; top.dispatchEvent(new Event('input', { bubbles: true }));
  app.root.querySelector<HTMLButtonElement>('.compare .pair button')!.click();
  if (ordering !== 'after') { app.changed(); app.changed(); await flush(); }
  app.answer(); await flush();
  if (ordering !== 'before') { app.changed(); app.changed(); await flush(); }
  expect(app.root.querySelector('.compare .notice')?.textContent).toContain('Counted: Alpha over Beta.');
  expect(top.value).toBe('7'); // F-API-1: an event never replaces the person's number.
});

test('s635_3_ac3_f_api_1_typed_prior_survives_events_on_both_sides_of_reply', async () => {
  const app = await mount(false, false, true);
  const input = app.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
  input.value = '725'; input.dispatchEvent(new Event('input', { bubbles: true }));
  app.changed(); app.changed(); await flush();
  app.root.querySelector<HTMLButtonElement>('.prior-row button')!.click(); await flush();
  app.changed(); app.changed(); await flush();
  expect(app.root.querySelector('.prior-row .notice')?.textContent).toContain('Counted.');
  expect(app.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')?.value).toBe('725');
});

test.each(['tier', 'prior'] as const)('s635_3_ac2_f_api_1_stored_%s_survives_failed_refresh', async kind => {
  const app = await mount(false, false, kind === 'prior', false, 'self', kind === 'tier', null, false, false, {}, [], 'not_granted', true);
  if (kind === 'tier') app.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!.click();
  else {
    const number = app.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
    number.value = '725'; number.dispatchEvent(new Event('input', { bubbles: true }));
    app.root.querySelector<HTMLButtonElement>('.prior-row button')!.click();
  }
  await flush();
  const selector = kind === 'tier' ? '.tier-board .notice' : '.prior-row .notice';
  expect(app.root.querySelector(selector)?.textContent).toContain('Saved; the view could not refresh.');
  app.recover(); await flush();
  expect(app.root.querySelector(selector)?.textContent).toContain('Counted.');
});

test.each([
  ['a', 'Counted: Alpha over Beta.'],
  ['b', 'Counted: Beta over Alpha.'],
  ['equal', 'Counted: Alpha and Beta are equal.'],
] as const)('s634_r2_%s_choice_is_marked_while_saving_and_named_afterward', async (choice, wording) => {
  const app = await mount();
  const button = choice === 'equal' ? app.root.querySelector<HTMLButtonElement>('.compare .equal')! : app.root.querySelectorAll<HTMLButtonElement>('.compare .pair button')[choice === 'a' ? 0 : 1];
  button.click(); await flush();
  expect(button.classList.contains('saving-choice')).toBe(true);
  expect(app.root.querySelectorAll('.compare .saving-choice')).toHaveLength(1);
  expect(app.root.querySelector('.compare .saving-answer')?.textContent).toBe('Saving answer…');
  expect(app.root.querySelector('.compare .saving-answer')?.previousElementSibling).toBe(app.root.querySelector('.compare .equal'));
  app.answer(); await flush();
  expect(app.root.querySelector('.compare .notice')?.textContent).toContain(wording);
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
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  app.answer(); await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(1001);
  app.root.querySelector<HTMLButtonElement>('.compare .notice button')!.click(); await vi.advanceTimersByTimeAsync(0);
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
  expect(judge.getAttribute('aria-label')).toBe('Judge local/triage, agent');
  expect(mute.getAttribute('aria-label')).toBe('Mute local/triage, agent');
  judge.focus(); judge.click(); await flush();
  expect(document.activeElement).toBe(judge);
  expect(judge.getAttribute('aria-disabled')).toBe('true');
  app.saveFrame(); await flush();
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
  expect(app.root.querySelector('.pin-mark:not(.pin-mark-hidden)')?.textContent).toContain('Pinned');
  const button = app.root.querySelector<HTMLButtonElement>('.pin-action[aria-label^="Pin Alpha"]');
  expect(button).not.toBeNull();
  expect(button?.getAttribute('aria-label')).toContain('pinned by someone else');
  button!.click(); await flush();
  expect(app.calls.mock.calls.find(call => call[0] === 'api.pin-as')?.[1]).toMatchObject({ subject: 'a', pinned: true });
});

test('s635_3_ac4_f_api_1_unpin_does_not_offer_retract_for_old_pin', async () => {
  const app = await mount(false, false, true);
  app.root.querySelector<HTMLButtonElement>('.pin-action[aria-label="Pin Alpha"]')!.click(); await flush();
  app.root.querySelector<HTMLButtonElement>('.pin-action[aria-label="Unpin Alpha"]')!.click(); await flush();
  expect(app.root.querySelector('.standings .notice')?.textContent).toContain('Unpinned.');
  expect(app.root.querySelector('.standings .notice button')).toBeNull();
});

test('s634_r2_review_wording_uses_only_own_pin', async () => {
  const app = await mount(false, false, false, true, 'self', false, null, false, true);
  expect(app.root.querySelector('.review-question')?.textContent).toContain('Your pin between Alpha and Beta');
  expect(app.root.querySelector('.review-question')?.textContent).not.toContain('Your pin on Alpha');
});

test('s634_r1_counted_stays_beside_tier_prior_and_pin_actions', async () => {
  const tier = await mount(false, false, false, false, 'self', true);
  tier.root.querySelector<HTMLButtonElement>('[aria-label="Place Alpha in tier S"]')!.click(); await flush();
  expect(tier.root.querySelector('.tier-board .notice')?.textContent).toContain('Counted.');
  expect(tier.root.querySelectorAll('.tier-chip[data-subject="a"] button[aria-label="Retract your tier for Alpha"]')).toHaveLength(1);
  unmount();
  const prior = await mount(false, false, true);
  const input = prior.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
  input.value = '725'; input.dispatchEvent(new Event('input', { bubbles: true }));
  prior.root.querySelector<HTMLButtonElement>('.prior-row button')!.click(); await flush();
  expect(prior.root.querySelector('.prior-row .notice')?.textContent).toContain('Counted.');
  expect(prior.root.querySelectorAll('.prior-row button[aria-label="Retract your prior for Alpha"]')).toHaveLength(1);
  unmount();
  const pin = await mount(false, false, true);
  pin.root.querySelector<HTMLButtonElement>('.pin-action')!.click(); await flush();
  expect(pin.root.querySelector('.standings .notice')?.textContent).toContain('Counted.');
});

test.each(['wheel', 'touchstart', 'keydown', 'scroll'])('s634_r2_%s_cancels_pending_notice_reveal', async type => {
  const app = await mount(false, false, false, false, 'self', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); fakeFrame();
  app.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!.click(); await settleFake();
  await new Promise(resolve => requestAnimationFrame(resolve));
  const note = app.root.querySelector<HTMLElement>('.tier-board .notice')!;
  const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  vi.spyOn(note, 'getBoundingClientRect').mockReturnValue({ top: 1180, bottom: 1200, left: 0, right: 100, width: 100, height: 20 } as DOMRect);
  window.dispatchEvent(type === 'keydown' ? new KeyboardEvent('keydown', { key: 'ArrowDown' }) : new Event(type));
  await vi.advanceTimersByTimeAsync(520);
  expect(scroll).not.toHaveBeenCalled();
});

test('s634_r2_reveal_does_not_move_retract_over_pressed_tier_control', async () => {
  const app = await mount(false, false, false, false, 'self', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); fakeFrame();
  const button = app.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!;
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ top: 100, bottom: 140, left: 0, right: 100, width: 100, height: 40 } as DOMRect);
  button.focus(); button.click(); await settleFake();
  await new Promise(resolve => requestAnimationFrame(resolve));
  const note = app.root.querySelector<HTMLElement>('.tier-board .notice')!;
  vi.spyOn(note, 'getBoundingClientRect').mockReturnValue({ top: 800, bottom: 850, left: 0, right: 120, width: 120, height: 50 } as DOMRect);
  vi.spyOn(note.querySelector('button')!, 'getBoundingClientRect').mockReturnValue({ top: 220, bottom: 260, left: 0, right: 100, width: 100, height: 40 } as DOMRect);
  const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  await vi.advanceTimersByTimeAsync(520);
  expect(scroll).not.toHaveBeenCalled();
});

test('s634_r3_counted_comparison_never_calls_a_scroll_reveal', async () => {
  const app = await mount();
  const listeners = vi.spyOn(window, 'addEventListener');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); fakeFrame();
  const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
  const intoView = vi.fn();
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: intoView });
  try {
    app.root.querySelector<HTMLButtonElement>('.compare .pair button')!.click(); await settleFake();
    app.answer(); await settleFake(); await vi.advanceTimersByTimeAsync(500);
    expect(scroll).not.toHaveBeenCalled();
    expect(intoView).not.toHaveBeenCalled();
    expect(listeners.mock.calls.some(([name]) => name === 'wheel' || name === 'touchstart')).toBe(true); // A later refusal may need a cancellable reveal.
  } finally {
    if (descriptor) Object.defineProperty(Element.prototype, 'scrollIntoView', descriptor);
    else Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  }
});

test('s635_3_ac4_f_api_1_counted_last_pair_holds_height_and_keyboard_focus', async () => {
  const app = await mount(false, false, false, false, 'self', false, null, false, false, {}, [], 'not_granted', false, false, true);
  const area = app.root.querySelector<HTMLElement>('.pair-area')!;
  vi.spyOn(area, 'getBoundingClientRect').mockReturnValue({ height: 240 } as DOMRect);
  const choice = app.root.querySelector<HTMLButtonElement>('.compare .pair button')!;
  choice.focus(); choice.click(); await flush(); app.answer(); await flush();
  expect(area.style.minHeight).toBe('240px');
  expect(document.activeElement).toBe(app.root.querySelector('.compare .notice button'));
});

test('s634_r3_tier_reveal_fires_when_the_person_did_not_move', async () => {
  const app = await mount(false, false, false, false, 'self', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); fakeFrame();
  app.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!.click(); await settleFake();
  await new Promise(resolve => requestAnimationFrame(resolve));
  const note = app.root.querySelector<HTMLElement>('.tier-board .notice')!;
  vi.spyOn(note, 'getBoundingClientRect').mockReturnValue({ top: 1180, bottom: 1200, left: 0, right: 100, width: 100, height: 20 } as DOMRect);
  const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  await vi.advanceTimersByTimeAsync(470);
  expect(scroll).toHaveBeenCalledTimes(1);
});

test('s634_r3_wheel_while_tier_call_waits_cancels_the_reveal', async () => {
  const app = await mount(false, false, false, false, 'self', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); fakeFrame();
  const original = window.watane.call;
  let release = () => {};
  window.watane.call = async (name, args) => { if (name === 'api.tier-as') await new Promise<void>(resolve => { release = resolve; }); return original(name, args); };
  app.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!.click(); await settleFake();
  window.dispatchEvent(new Event('wheel'));
  release(); await settleFake();
  const note = app.root.querySelector<HTMLElement>('.tier-board .notice')!;
  vi.spyOn(note, 'getBoundingClientRect').mockReturnValue({ top: 1180, bottom: 1200, left: 0, right: 100, width: 100, height: 20 } as DOMRect);
  const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  await vi.advanceTimersByTimeAsync(470);
  expect(scroll).not.toHaveBeenCalled();
});

test('s634_r3_counted_retract_waits_a_second_after_refresh_for_every_action', async () => {
  for (const kind of ['prefer', 'tier', 'pin', 'prior'] as const) {
    const app = await mount(false, false, kind === 'pin' || kind === 'prior', false, 'self', kind === 'tier');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); fakeFrame();
    if (kind === 'prefer') {
      app.root.querySelector<HTMLButtonElement>('.compare .pair button')!.click(); await settleFake();
      app.answer();
    } else if (kind === 'tier') app.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!.click();
    else if (kind === 'pin') app.root.querySelector<HTMLButtonElement>('.pin-action')!.click();
    else {
      const input = app.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
      input.value = '725'; input.dispatchEvent(new Event('input', { bubbles: true }));
      app.root.querySelector<HTMLButtonElement>('.prior-row button')!.click();
    }
    await settleFake();
    const scope = kind === 'prefer' ? '.compare' : kind === 'tier' ? '.tier-board' : kind === 'pin' ? '.standings' : '.prior-row';
    const retract = app.root.querySelector<HTMLButtonElement>(`${scope} .notice button`)!;
    expect(retract, kind).not.toBeNull();
    let elapsed = 0;
    for (const at of [100, 500, 900]) {
      await vi.advanceTimersByTimeAsync(at - elapsed); elapsed = at;
      expect(retract.getAttribute('aria-disabled'), `${kind} at ${at} ms`).toBe('true');
      retract.click(); await settleFake();
      expect(app.calls.mock.calls.filter(call => call[0] === 'api.retract-as'), `${kind} at ${at} ms`).toHaveLength(0);
    }
    await vi.advanceTimersByTimeAsync(101);
    expect(retract.getAttribute('aria-disabled'), kind).toBe('false');
    retract.click(); await settleFake();
    expect(app.calls.mock.calls.filter(call => call[0] === 'api.retract-as'), kind).toHaveLength(1);
    unmount(); vi.restoreAllMocks(); vi.useRealTimers();
  }
});

test('s635_3_ac4_f_api_1_slow_refresh_starts_retract_lock_after_settlement', async () => {
  const app = await mount(false, false, false, false, 'self', true, null, false, false, {}, [], 'not_granted', false, true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); fakeFrame();
  app.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!.click();
  await settleFake();
  const retract = app.root.querySelector<HTMLButtonElement>('.tier-board .notice button')!;
  expect(retract.getAttribute('aria-disabled')).toBe('true');
  await vi.advanceTimersByTimeAsync(1500);
  expect(retract.getAttribute('aria-disabled')).toBe('true');
  expect(app.releaseRefresh()).toBe(true); for (let i = 0; i < 100; i++) await Promise.resolve(); await settleFake();
  expect(app.root.querySelector<HTMLButtonElement>('.tier-board .notice button')?.getAttribute('aria-disabled')).toBe('true');
  await vi.advanceTimersByTimeAsync(1001);
  expect(app.root.querySelector<HTMLButtonElement>('.tier-board .notice button')?.getAttribute('aria-disabled')).toBe('false');
});

test('s634_r1_non_creator_cannot_toggle_judge_or_mute', async () => {
  const app = await mount(false, false, false, false, 'local/other');
  const buttons = app.root.querySelectorAll<HTMLButtonElement>('.mod-agent-voices button');
  expect(buttons).toHaveLength(2);
  expect(buttons[0].disabled).toBe(true);
  expect(buttons[1].disabled).toBe(true);
  buttons[0].click(); buttons[1].click(); await flush();
  expect(app.calls.mock.calls.some(call => call[0] === 'api.set-frame')).toBe(false);
});

test.each(['Judge', 'Mute'] as const)('s634_r2_removed_%s_voice_focuses_next_then_heading', async action => {
  const field = action === 'Judge' ? 'judge-voices' : 'muted-voices';
  const other = 'agent:local/ranking/for:local/other';
  const triage = 'agent:local/ranking/for:local/triage';
  const app = await mount(false, false, false, false, 'self', false, null, false, false, { [field]: [other, triage] }, []);
  const button = app.root.querySelector<HTMLButtonElement>(`.mod-agent-voices button[aria-label="${action} local/other, agent"]`)!;
  button.focus(); button.click(); await flush(); app.saveFrame(); await flush();
  expect(document.activeElement?.getAttribute('aria-label')).toBe(`${action} local/triage, agent`);
  (document.activeElement as HTMLButtonElement).click(); await flush(); app.saveFrame(); await flush();
  expect(document.activeElement).toBe(app.root.querySelector('.mod-agent-voices h3'));
});

test('s634_r2_not_creator_refusal_is_a_sentence', async () => {
  const app = await mount(false, false, false, false, 'self', false, null, true, false, {}, undefined, 'not_creator');
  app.root.querySelector<HTMLButtonElement>('.mod-agent-voices button')!.click(); await flush();
  expect(app.root.querySelector('[role="alert"]')?.textContent).toContain("Only the ranking's creator can change this frame.");
});

test('s634_r1_untouched_prior_shows_only_own_current_and_follows_changes', async () => {
  const app = await mount(false, false, true);
  const input = app.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
  expect(input.value).toBe(''); // the fused 400 belongs to another voice
  app.setOwnPrior(600); app.changed(); await flush();
  expect(input.value).toBe('600');
  expect(app.root.querySelector<HTMLInputElement>('.prior-row input:not([type="number"])')?.value).toBe('Mine');
  input.value = '725'; input.dispatchEvent(new Event('input', { bubbles: true }));
  app.setOwnPrior(800); app.changed(); await flush();
  expect(input.value).toBe('725');
});

test('s634_r2_focused_prior_fields_keep_their_values_on_changed_refresh', async () => {
  const app = await mount(false, false, true, false, 'self', false, 600);
  const [number, label] = Array.from(app.root.querySelectorAll<HTMLInputElement>('.prior-row[data-subject="a"] input'));
  number.focus(); app.setOwnPrior(800); app.changed(); await flush();
  expect(number.value).toBe('600');
  label.focus(); app.setOwnPrior(900, 'Other label'); app.changed(); await flush();
  expect(label.value).toBe('Mine');
});

test('s634_r3_prior_fields_follow_own_state_after_untouched_blur_but_keep_typed_text', async () => {
  const app = await mount(false, false, true, false, 'self', false, 600);
  const [number, label] = Array.from(app.root.querySelectorAll<HTMLInputElement>('.prior-row[data-subject="a"] input'));
  number.focus(); app.setOwnPrior(700); app.changed(); await flush();
  expect(number.value).toBe('600');
  number.blur(); app.setOwnPrior(800); app.changed(); await flush();
  expect(number.value).toBe('800');
  label.focus(); app.setOwnPrior(800, 'New label'); app.changed(); await flush();
  expect(label.value).toBe('Mine');
  label.blur(); app.setOwnPrior(800, 'Newest label'); app.changed(); await flush();
  expect(label.value).toBe('Newest label');
  number.value = '725'; number.dispatchEvent(new Event('input', { bubbles: true })); number.blur();
  label.value = 'Typed label'; label.dispatchEvent(new Event('input', { bubbles: true })); label.blur();
  app.setOwnPrior(900, 'Outside label'); app.changed(); await flush();
  expect([number.value, label.value]).toEqual(['725', 'Typed label']);
});

test('s634_r3_prior_validation_and_tier_host_errors_stay_by_the_control', async () => {
  const prior = await mount(false, false, true);
  const priorCall = window.watane.call;
  window.watane.call = async (name, args) => name === 'api.prior-as' ? { err: 'empty_label' } : priorCall(name, args);
  const number = prior.root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
  number.value = '725'; number.dispatchEvent(new Event('input', { bubbles: true }));
  prior.root.querySelector<HTMLButtonElement>('.prior-row button')!.click(); await flush();
  expect(prior.root.querySelector('.prior-row[data-subject="a"] [role="alert"]')?.textContent?.trim()).toBe('Not saved: Give the prior a label.');
  expect(prior.root.querySelector('main > [role="alert"]')).toBeNull();
  unmount();
  const tier = await mount(false, false, false, false, 'self', true);
  const tierCall = window.watane.call;
  window.watane.call = async (name, args) => name === 'api.tier-as' ? { err: 'too_many_page_calls' } : tierCall(name, args);
  tier.root.querySelector<HTMLButtonElement>('.tier-board button[aria-label="Place Alpha in tier S"]')!.click(); await flush();
  expect(tier.root.querySelector('.tier-chip[data-subject="a"] [role="alert"]')?.textContent?.trim()).toBe('Not saved: Too many page calls. Try again shortly.');
  expect(tier.root.querySelector('main > [role="alert"]')).toBeNull();
});

test('s634_r1_reading_an_entry_does_not_clear_counted_pair_notice', async () => {
  const app = await mount();
  app.root.querySelector<HTMLButtonElement>('.compare .pair button')!.click(); await flush();
  app.answer(); await flush();
  expect(app.root.querySelector('.compare .notice')?.textContent).toContain('Alpha over Beta');
  app.root.querySelector<HTMLButtonElement>('.entries button')!.click(); await flush();
  expect(app.root.querySelector('.compare .notice')?.textContent).toContain('Counted:');
});

test('s634_r1_typed_muted_voices_and_toggle_survive_each_other_in_one_tab', async () => {
  const app = await mount();
  const input = Array.from(app.root.querySelectorAll<HTMLInputElement>('.form-grid label input'))
    .find(node => node.closest('label')?.textContent?.includes('Muted voices'))!;
  input.value = 'agent:local/ranking/for:local/other';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const mute = app.root.querySelector<HTMLButtonElement>('.mod-agent-voices button[aria-label="Mute local/triage, agent"]')!;
  mute.click(); await flush();
  const expected = ['agent:local/ranking/for:local/other', 'agent:local/ranking/for:local/triage'];
  expect(app.calls.mock.calls.filter(call => call[0] === 'api.set-frame')[0][1].frame['muted-voices']).toEqual(['agent:local/ranking/for:local/triage']);
  expect(input.value).toBe('agent:local/ranking/for:local/other');
  app.saveFrame(); await flush();
  expect(input.value).toBe(expected.join(', '));
  app.root.querySelector<HTMLButtonElement>('.card .actions button')!.click(); await flush();
  expect(app.calls.mock.calls.filter(call => call[0] === 'api.set-frame')[1][1].frame['muted-voices']).toEqual(expected);
  app.saveFrame(); await flush();
  expect(mute.getAttribute('aria-pressed')).toBe('true');
});

test('s634_d1_judge_does_not_publish_unsaved_title_criterion_or_top', async () => {
  const app = await mount();
  const title = app.root.querySelector<HTMLInputElement>('.card:has(.mod-agent-voices) label:first-child input')!;
  const criterion = Array.from(app.root.querySelectorAll<HTMLInputElement>('.card:has(.mod-agent-voices) .form-grid input'))
    .find(node => node.closest('label')?.textContent?.includes('Criterion'))!;
  const top = app.root.querySelector<HTMLInputElement>('.card:has(.mod-agent-voices) input[type="number"]')!;
  for (const [input, value] of [[title, 'Draft title'], [criterion, 'Draft criterion'], [top, '7']] as const) {
    input.value = value; input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  app.root.querySelector<HTMLButtonElement>('.mod-agent-voices button[aria-label^="Judge"]')!.click(); await flush();
  const sent = app.calls.mock.calls.find(call => call[0] === 'api.set-frame')?.[1].frame;
  expect([sent.title, sent.criterion, sent['top-k']]).toEqual(['What next?', 'More useful', 2]);
  app.saveFrame(); await flush();
  expect([title.value, criterion.value, top.value]).toEqual(['Draft title', 'Draft criterion', '7']);
});

test('s634_d1_untyped_muted_list_follows_another_tabs_change_after_toggle', async () => {
  const app = await mount();
  const input = Array.from(app.root.querySelectorAll<HTMLInputElement>('.form-grid label input'))
    .find(node => node.closest('label')?.textContent?.includes('Muted voices'))!;
  app.root.querySelector<HTMLButtonElement>('.mod-agent-voices button[aria-label^="Mute"]')!.click(); await flush();
  app.saveFrame(); await flush();
  app.changeMutedVoices(['agent:local/ranking/for:local/other']); await flush();
  expect(input.value).toBe('agent:local/ranking/for:local/other');
});

test('s634_d1_refused_toggle_leaves_typed_frame_form_unchanged', async () => {
  const app = await mount(false, false, false, false, 'self', false, null, true);
  const title = app.root.querySelector<HTMLInputElement>('.card:has(.mod-agent-voices) label:first-child input')!;
  const muted = Array.from(app.root.querySelectorAll<HTMLInputElement>('.form-grid label input'))
    .find(node => node.closest('label')?.textContent?.includes('Muted voices'))!;
  title.value = 'Draft title'; title.dispatchEvent(new Event('input', { bubbles: true }));
  muted.value = 'agent:local/ranking/for:local/other'; muted.dispatchEvent(new Event('input', { bubbles: true }));
  app.root.querySelector<HTMLButtonElement>('.mod-agent-voices button[aria-label^="Mute"]')!.click(); await flush();
  expect([title.value, muted.value]).toEqual(['Draft title', 'agent:local/ranking/for:local/other']);
  expect(app.root.querySelector('[role="alert"]')?.textContent).toContain('Approve ranking access');
});
