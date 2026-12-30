/** Ranking interaction checks, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 5,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 };
const calls: { name: string; args: unknown }[] = [];
const disposers: (() => void)[] = [];
const responses: Record<string, unknown> = {
  'api.list': [ranking], 'api.entries': [{ subject: 'a', title: 'Alpha', body: '', included: true }, { subject: 'b', title: 'Beta', body: '', included: true }],
  'api.role-voice': 'agent:local/ranking/comparer-careful/careful',
  'api.order': [], 'api.top': [], 'api.own': [], 'api.next-pairs': [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }],
  'api.prefer': 'draft:1', 'api.pending-drafts': [], 'api.standings': [], 'api.chosen-prior': 'none',
  'api.entry-inspections': [{ entry: 'a', rows: [] }, { entry: 'b', rows: [] }],
};
const flush = async () => { await new Promise(resolve => setTimeout(resolve, 0)); };
const conflict = () => Object.assign(new Error('wording can change'), { code: 'conflict' });
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.innerHTML = ''; calls.length = 0; vi.useRealTimers(); });
test('s627_ac1_pair_choice_states_now_and_shows_entry_titles', async () => {
  // F-PRF-1: this test checks the named behavior in its assertions below.
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args }); return { ok: responses[name] ?? null }; }),
    on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root));
  await flush();
  const rankingButton = Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'));
  // F-APP-K1: the list exposes a ranking with its criterion and entry count.
  expect(rankingButton?.textContent).toContain('2 entries · More useful now');
  expect(rankingButton).toBeDefined(); rankingButton!.click(); await flush();
  expect(root.textContent).toContain('Alpha'); expect(root.textContent).toContain('Beta');
  const left = Array.from(root.querySelectorAll<HTMLButtonElement>('.pair button'))[0];
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  expect(left).toBeDefined(); left.click(); await vi.advanceTimersByTimeAsync(0);
  expect(calls.find(call => call.name === 'api.prefer-as')?.args).toMatchObject({ ranking: 'local/ranking#subject.ranking:1', a: 'a', b: 'b', choice: 'a', voice: 'self' });
  expect(root.querySelector('.notice')?.textContent).toContain('Counted: Alpha over Beta.');
  expect(root.querySelector<HTMLButtonElement>('.notice button')?.textContent).toBe('Retract');
  expect(root.textContent).not.toContain('Pending drafts');
  await vi.advanceTimersByTimeAsync(1001);
  root.querySelector<HTMLButtonElement>('.notice button')!.click(); await vi.advanceTimersByTimeAsync(0);
  expect(calls.find(call => call.name === 'api.retract-as')?.args).toEqual({ ranking: 'local/ranking#subject.ranking:1', a: 'a', b: 'b', kind: 'prefer', voice: 'self' });
  expect(root.querySelector('.notice')?.textContent).toContain('Retracted.');
});

test('s627_ac3_self_state_refusal_links_to_attitudes_without_a_draft', async () => {
  // F-AGT-7: a refusal is named and never converted into a draft.
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args });
      return name === 'api.prefer-as' ? { err: 'self_state_not_granted' } : { ok: responses[name] ?? null }; }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  root.querySelector<HTMLButtonElement>('.pair button')!.click(); await flush();
  expect(root.querySelector('[role=alert]')?.textContent).toContain("Ranking can't state as you yet. Allow it on Attitudes, then choose again.");
  expect(root.querySelector<HTMLAnchorElement>('[role=alert] a')?.href).toContain('attitudes.localhost');
  expect(calls.some(call => call.name === 'api.prefer')).toBe(false);
  expect(root.querySelector('.pair')).not.toBeNull();
});

test.each([
  ['prefer', 'none'], ['tier', 'tiers'], ['prior', 'stated'], ['pin', 'none'],
] as const)('s627_r1_%s_refusals_keep_their_names', async (kind, prior) => {
  for (const code of ['not_granted', 'self_state_not_granted']) {
    Object.defineProperty(window, 'watane', { configurable: true, value: {
      call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args });
        if (name === `api.${kind}-as`) return { err: code };
        if (name === 'api.chosen-prior') return { ok: prior };
        if (name === 'api.standings') return { ok: [standing({})] };
        if (name === 'api.inspect' || name === 'api.attributions') return { ok: [] };
        return { ok: responses[name] ?? null };
      }), on: vi.fn(),
    } });
    const root = document.createElement('div'); document.body.append(root);
    const dispose = render(() => <App />, root); await flush();
    Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
    if (kind === 'prefer') root.querySelector<HTMLButtonElement>('.pair button')!.click();
    if (kind === 'tier') root.querySelector<HTMLButtonElement>('button[aria-label="Place Alpha in tier S"]')!.click();
    if (kind === 'prior') {
      const input = root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
      input.value = '500'; input.dispatchEvent(new Event('input', { bubbles: true }));
      root.querySelector<HTMLButtonElement>('.prior-row button')!.click();
    }
    if (kind === 'pin') root.querySelector<HTMLButtonElement>('.pin-action')!.click();
    await flush();
    const alert = root.querySelector('[role=alert]')?.textContent ?? '';
    expect(alert).toContain(code === 'not_granted' ? 'Approve ranking access' : "Ranking can't state as you yet");
    expect(root.querySelector('.notice')?.textContent ?? '').not.toContain('Counted.');
    dispose(); root.remove(); calls.length = 0;
  }
});

test('s513_ac3_f_shw_k2_trims_criterion_and_has_one_question_mark', async () => {
  // F-SHW-K2: the showcase comparison prompt does not double a criterion's punctuation.
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string) => ({ ok: name === 'api.list' ? [{ ...ranking, frame: { ...frame, criterion: '  Which film is better made?  ' } }] : responses[name] ?? null })), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  expect(root.querySelector('.compare-criterion')?.textContent).toBe('Which film is better made?');
});

test.each(['craft?', 'craft ?', 'Funny?', 'craft??'])('s544_r1_f_shw_k2_short_criterion_%s_keeps_the_ask', async criterion => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string) => ({ ok: name === 'api.list' ? [{ ...ranking, frame: { ...frame, criterion } }] : responses[name] ?? null })), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  expect(root.querySelector('.compare-criterion')?.textContent).toBe(`Which is higher on ${criterion.replace(/\s*\?+$/, '')}?`);
});

test('f1_4_two_keys_during_send_answer_one_pair', async () => {
  // F-SHW-K2: one key answers the shown pair, then the card advances.
  let finish: ((value: { ok: string }) => void) | undefined;
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn((name: string, args: unknown) => {
      calls.push({ name, args });
      if (name === 'api.prefer-as') return new Promise(resolve => { finish = resolve; });
      return Promise.resolve({ ok: responses[name] ?? null });
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click();
  await flush();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  await flush();
  expect(calls.filter(call => call.name === 'api.prefer-as')).toHaveLength(1);
  expect(root.querySelector('.pair button')?.getAttribute('aria-disabled')).toBe('true');
  finish?.({ ok: 'draft:1' }); await flush();
});

test('s284_ac1_one_click_uses_demo_operation_and_refreshes', async () => {
  const calls: string[] = [];
  const turnArgs: unknown[] = [];
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push(name); if (name === 'api.role-turn') turnArgs.push(args); if (name === 'api.run-demo') return { ok: 'local/ranking#subject.ranking:demo' };
      if (name === 'api.list') return { ok: [{ ...ranking, id: 'local/ranking#subject.ranking:demo', space: 'ranking-films-demo' }] };
      return { ok: responses[name] ?? [] }; }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  await flush(); await flush();
  expect(calls).toContain('api.run-demo');
  expect(calls.filter(name => name === 'api.role-turn')).toHaveLength(1);
  expect(turnArgs[0]).toMatchObject({ ranking: 'local/ranking#subject.ranking:demo', role: 'comparer-careful', profile: 'careful', pair: null });
  expect(calls.filter(name => name === 'api.standings')).toHaveLength(2);
  expect(calls).not.toContain('api.open-attitudes');
  expect(root.textContent).toContain('A comparer agent added a preference');
});

test.each(['success', 'refused'])('s508_ac1_af2_demo_waits_for_event_refresh_before_%s_turn', async outcome => {
  // AF2, F-AGT-1, F-AGT-3: the page must finish its index-writing read before the role turn.
  let handler: ((event: { type: string }) => void) | undefined;
  let finishPairs: ((value: { ok: unknown[] }) => void) | undefined;
  let refreshing = false;
  let heldOnce = false;
  let agentCounted = false;
  let orderAfterTurn = false;
  const calls: string[] = [];
  const demoRanking = { ...ranking, id: 'local/ranking#subject.ranking:demo', space: 'ranking-films-demo' };
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    on: vi.fn((h: (event: { type: string }) => void) => { handler = h; }),
    call: vi.fn(async (name: string) => {
      calls.push(name);
      if (name === 'api.run-demo') { setTimeout(() => handler?.({ type: 'changed' }), 0); return { ok: 'local/ranking#subject.ranking:demo' }; }
      if (name === 'api.list') return { ok: [demoRanking] };
      if (name === 'api.next-pairs' && !heldOnce) {
        heldOnce = true;
        refreshing = true;
        return new Promise(resolve => { finishPairs = resolve; });
      }
      if (name === 'api.role-turn') {
        if (refreshing) throw conflict();
        if (outcome === 'refused') return { err: 'refused' };
        agentCounted = true;
        return { ok: 'attitude:agent' };
      }
      if (name === 'api.standings' && agentCounted) orderAfterTurn = true;
      return { ok: responses[name] ?? null };
    }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  for (let i = 0; i < 4; i++) await flush();
  expect(refreshing).toBe(true);
  expect(calls).not.toContain('api.role-turn');
  refreshing = false;
  finishPairs?.({ ok: responses['api.next-pairs'] as unknown[] });
  for (let i = 0; i < 5; i++) await flush();
  if (outcome === 'success') {
    expect(root.textContent).toContain('A comparer agent added a preference');
    expect(orderAfterTurn).toBe(true);
    expect(root.querySelector('[role=alert]')).toBeNull();
  } else {
    expect(root.querySelector('[role=alert]')?.textContent).toContain('refused');
    expect(root.querySelector('.sidebar button.selected')).not.toBeNull();
  }
});

test('s499_af2_one_comparer_click_awaits_one_role_call_and_refreshes', async () => {
  // AF2: one role call returns the attitude id; the page makes no completion call or answer poll.
  const agentRanking = { ...ranking, frame: { ...frame, 'comparer-profiles': ['bold'], 'judge-profiles': ['craft'] } };
  let finish: ((value: { ok: string }) => void) | undefined;
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn((name: string, args: unknown) => {
      calls.push({ name, args });
      if (name === 'api.role-turn') return new Promise(resolve => { finish = resolve; });
      return Promise.resolve({ ok: name === 'api.list' ? [agentRanking] : responses[name] ?? null });
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  const compare = Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Compare')!;
  const standingsBefore = calls.filter(call => call.name === 'api.standings').length;
  compare.click(); await flush();
  expect(calls.filter(call => call.name === 'api.role-turn')).toHaveLength(1);
  expect(calls.find(call => call.name === 'api.role-turn')?.args).toMatchObject({ role: 'comparer-bold', profile: 'bold', pair: null });
  expect(calls.filter(call => call.name === 'api.complete-role')).toHaveLength(0);
  expect(compare.disabled).toBe(true);
  const judge = Array.from(root.querySelectorAll('button')).filter(button => button.textContent === 'Compare')[1];
  expect(judge?.disabled).toBe(true); // F-AGT-4: a pending comparer turn also blocks the judge control.
  finish?.({ ok: 'attitude:1' }); await flush(); await flush();
  expect(calls.filter(call => call.name === 'api.standings').length).toBeGreaterThan(standingsBefore);
  expect(root.textContent).toContain('compared a pair');
});

test('s508_ac3_af2_manual_role_waits_for_in_flight_refresh', async () => {
  // AF2: a role button must not race an event refresh on ranking-index.
  const agentRanking = { ...ranking, frame: { ...frame, 'comparer-profiles': ['careful'] } };
  let handler: ((event: { type: string }) => void) | undefined;
  let finishPairs: ((value: { ok: unknown[] }) => void) | undefined;
  let hold = false;
  const calls: string[] = [];
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    on: vi.fn((h: (event: { type: string }) => void) => { handler = h; }),
    call: vi.fn(async (name: string) => {
      calls.push(name);
      if (name === 'api.list') return { ok: [agentRanking] };
      if (name === 'api.next-pairs' && hold) return new Promise(resolve => { finishPairs = resolve; });
      if (name === 'api.role-turn') return { ok: 'attitude:1' };
      return { ok: responses[name] ?? null };
    }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  hold = true;
  handler?.({ type: 'changed' }); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Compare')!.click(); await flush();
  expect(calls).not.toContain('api.role-turn');
  hold = false;
  finishPairs?.({ ok: responses['api.next-pairs'] as unknown[] }); await flush(); await flush();
  expect(calls.filter(name => name === 'api.role-turn')).toHaveLength(1);
});

test('s513_ac4_manual_role_turn_survives_failed_event_refresh', async () => {
  // F-AGT-1: an event read failure must not cancel the participant's role turn.
  const agentRanking = { ...ranking, frame: { ...frame, 'comparer-profiles': ['careful'] } };
  let handler: ((event: { type: string }) => void) | undefined;
  let rejectPairs: ((reason: Error) => void) | undefined;
  let failing = false;
  let attempts = 0;
  const calls: string[] = [];
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    on: vi.fn((h: (event: { type: string }) => void) => { handler = h; }),
    call: vi.fn(async (name: string) => {
      calls.push(name);
      if (name === 'api.list') return { ok: [agentRanking] };
      if (name === 'api.next-pairs' && failing) {
        attempts++;
        if (attempts === 1) return new Promise((_resolve, reject) => { rejectPairs = reject; });
        throw conflict();
      }
      if (name === 'api.role-turn') { failing = false; return { ok: 'attitude:1' }; }
      return { ok: responses[name] ?? null };
    }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('.sidebar button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  failing = true;
  handler?.({ type: 'changed' }); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Compare')!.click(); await flush();
  expect(calls).not.toContain('api.role-turn');
  handler?.({ type: 'changed' }); await flush();
  rejectPairs?.(conflict());
  for (let i = 0; i < 5; i++) await flush();
  expect(attempts).toBe(2);
  expect(calls.filter(name => name === 'api.role-turn')).toHaveLength(1);
  expect(root.textContent).toContain('compared a pair');
  expect(root.querySelector('[role=alert]')).toBeNull();
});

test('s544_ac3_f_api_1_strips_host_error_prefix', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    on: vi.fn(), call: vi.fn(async () => { throw new Error('WataneError: host unavailable'); }),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  expect(root.querySelector('[role=alert]')?.textContent?.trim()).toBe('host unavailable');
});

test.each(['refused', 'unavailable', 'failed', 'claim-held', 'session-limit'])('s504_ac1_s534_ac2_demo_turn_%s_keeps_seeded_ranking', async code => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string) => {
      calls.push({ name, args: null });
      if (name === 'api.run-demo') return { ok: 'local/ranking#subject.ranking:demo' };
      if (name === 'api.role-turn') return { err: code };
      if (name === 'api.list') return { ok: [{ ...ranking, id: 'local/ranking#subject.ranking:demo', space: 'ranking-films-demo' }] };
      return { ok: responses[name] ?? null };
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click();
  await flush(); await flush();
  expect(root.querySelector('.sidebar button.selected')?.textContent).toContain('What next?');
  // F-SHW-K1: the seeded order stays visible after a failed turn.
  expect(calls.filter(call => call.name === 'api.standings')).toHaveLength(2);
  const alert = root.querySelector('[role=alert]')?.textContent?.toLowerCase();
  if (code === 'claim-held') expect(alert).toContain('this pair is already being compared'); // F-AGT-1
  else if (code === 'session-limit') expect(alert).toContain('too many agent turns are active'); // F-AGT-1
  else expect(alert).toContain(code);
  if (code === 'refused') expect(alert).toContain('check that comparer-careful is enabled');
});

test.each(['refused', 'unavailable', 'failed', 'claim-held', 'session-limit', 'role-not-in-frame', 'no-pair'])('s499_af2_s534_ac1_f_agt_1_turn_%s_is_visible', async code => {
  // AF2: each typed C1 failure reaches a distinct visible message.
  const agentRanking = { ...ranking, frame: { ...frame, 'comparer-profiles': ['careful'] } };
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args });
      return name === 'api.role-turn' ? { err: code } : { ok: name === 'api.list' ? [agentRanking] : responses[name] ?? null }; }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Compare')!.click(); await flush();
  const message = root.querySelector('[role=alert]')?.textContent?.toLowerCase();
  const expected = code === 'claim-held' ? 'this pair is already being compared. try again later.'
    : code === 'session-limit' ? 'too many agent turns are active. try again later.'
    : code === 'role-not-in-frame' ? 'not in' : code === 'no-pair' ? 'no pair' : code;
  expect(message).toContain(expected); // F-SHW-K2: the two C1 cases have distinct, human-readable messages.
  expect(calls.filter(call => call.name === 'api.role-turn')).toHaveLength(1);
});

test.each(['not_granted', 'role_disabled', 'live_attitudes_present', 'role_missing'])('s284_ac3_demo_refusal_guides_to_attitudes %s', async code => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string) => name === 'api.run-demo' ? { err: code === 'role_disabled' ? `WataneError: ${code}` : code } : { ok: responses[name] ?? [] }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('Rank fifteen films'))!.click(); await flush();
  expect(root.querySelector('[role=alert]')?.textContent).toContain('ranking-films-demo');
  expect(root.querySelector('[role=alert] button')?.textContent).toContain('Open Attitudes');
  if (code === 'role_disabled') expect(root.querySelector('[role=alert]')?.textContent).toContain('Enable the comparer-careful role');
});

test('f1_6_pending_drafts_are_visible_with_attitudes_handoff', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => {
      calls.push({ name, args });
      if (name === 'api.pending-drafts') return { ok: [{ id: 'draft:1', author: 'self',
        voice: 'agent:local/ranking', subject: 'pair:2', value: [97], basis: 'opinion',
        state: 'draft', source: 'ranking', seq: 1 }] };
      return { ok: responses[name] ?? null };
    }), on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click();
  await flush();
  expect(root.textContent).toContain('Pending drafts');
  expect(root.textContent).toContain('1 awaiting confirmation');
  expect(root.textContent).toContain('Open Attitudes to confirm');
});

const standing = (extra: object) => ({ subject: 'a', title: 'Alpha', 'fused-milli': 640, 'tier-label': 'A', 'strength-milli': 500, 'prior-milli': 700,
  'prior-label': 'gut', 'prior-source': 'ranking page', comparisons: 3, split: true, certainty: 'sure', 'low-milli': 500, 'high-milli': 780,
  places: [{ voice: 'self', place: 1, tier: 'B' }, { voice: 'self', place: 2, tier: 'A' }, { voice: 'agent:x', place: 2, tier: 'C' }], ...extra });
async function mount(chosen: string, rows: object[]) {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args });
      if (name === 'api.chosen-prior') return { ok: chosen };
      if (name === 'api.standings') return { ok: rows };
      return { ok: responses[name] ?? null }; }),
    on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  return root;
}

test('ac1_prior_select_shows_choice_and_calls_choose_prior', async () => {
  // F-RNK-4, F-APP-K2: this test checks the named behavior in its assertions below.
  const root = await mount('tiers', []);
  const select = root.querySelector<HTMLSelectElement>('select[aria-label="Prior"]')!;
  expect(select.value).toBe('tiers');
  select.value = 'stated'; select.dispatchEvent(new Event('change', { bubbles: true })); await flush();
  expect(calls.find(call => call.name === 'api.choose-prior')?.args).toEqual({ ranking: 'local/ranking#subject.ranking:1', prior: 'stated' });
});

test('s627_ac1_tier_board_places_own_newest_tier_at_once', async () => {
  // F-SHW-K5: this test checks the named behavior in its assertions below.
  const root = await mount('tiers', [standing({}), standing({ subject: 'b', title: 'Beta', places: [] })]);
  const column = (tier: string) => root.querySelector(`.tier-column[data-tier="${tier}"]`)!;
  expect(column('A').textContent).toContain('Alpha'); expect(column('unplaced').textContent).toContain('Beta');
  root.querySelector<HTMLButtonElement>('button[aria-label="Place Beta in tier S"]')!.click(); await flush();
  expect(calls.find(call => call.name === 'api.tier-as')?.args).toEqual({ ranking: 'local/ranking#subject.ranking:1', subject: 'b', tier: 'S', voice: 'self' });
  expect(root.querySelector('.notice')?.textContent).toContain('Counted.');
  calls.length = 0;
  column('A').querySelector('.tier-chip')!.dispatchEvent(new Event('dragstart', { bubbles: true }));
  column('D').dispatchEvent(new Event('drop', { bubbles: true, cancelable: true })); await flush();
  expect(calls.find(call => call.name === 'api.tier-as')?.args).toMatchObject({ subject: 'a', tier: 'D', voice: 'self' });
});

test('ac2_tier_board_is_hidden_without_tiers', async () => {
  const root = await mount('none', [standing({})]);
  expect(root.querySelector('.tier-board')).toBeNull();
});

test('s627_ac1_stated_prior_row_counts_and_shows_source', async () => {
  // F-APP-K3: this test checks the named behavior in its assertions below.
  const root = await mount('stated', [standing({})]);
  expect(root.querySelector('.prior-row')!.textContent).toContain('gut');
  expect(root.querySelector('.prior-row')!.textContent).toContain('ranking page');
  const [num, label] = Array.from(root.querySelectorAll<HTMLInputElement>('.prior-row input'));
  num.value = '800'; num.dispatchEvent(new Event('input', { bubbles: true }));
  label.value = 'sure bet'; label.dispatchEvent(new Event('input', { bubbles: true }));
  Array.from(root.querySelectorAll('button')).find(button => button.textContent === 'Save prior')!.click(); await flush();
  expect(calls.find(call => call.name === 'api.prior-as')?.args).toEqual({ ranking: 'local/ranking#subject.ranking:1', subject: 'a', 'per-mille': 800, label: 'sure bet', source: '', voice: 'self' });
  expect(root.querySelector('.notice')?.textContent).toContain('Counted.');
});

test('ac4_ladder_renders_standings', async () => {
  // F-SHW-K1: the ladder shows each entry's strength and certainty band.
  const root = await mount('none', [standing({}), standing({ subject: 'b', title: 'Beta', 'fused-milli': null, split: false, certainty: 'likely', places: [] })]);
  const [first, second] = Array.from(root.querySelectorAll('.standings li'));
  for (const part of ['Alpha', '0.640', 'strength 0.500', 'prior 0.700', '3 comparisons', '0.500 to 0.780', 'sure', 'Split', 'x: #2 C']) expect(first.textContent).toContain(part);
  expect(second.textContent).toContain('no signal'); expect(second.textContent).toContain('likely');
});

test('f1_2_tier_board_keeps_own_tier_under_a_lens_without_self', async () => {
  Object.defineProperty(window, 'watane', { configurable: true, value: {
    call: vi.fn(async (name: string, args: unknown) => { calls.push({ name, args });
      if (name === 'api.chosen-prior') return { ok: 'tiers' };
      if (name === 'api.standings') {
        const voices = (args as { lens: { voices: string[] } }).lens.voices;
        return { ok: [standing({ places: voices.includes('agents') ? [] : [{ voice: 'self', place: 1, tier: 'A' }] })] };
      }
      return { ok: responses[name] ?? null }; }),
    on: vi.fn(),
  } });
  const root = document.createElement('div'); document.body.append(root);
  disposers.push(render(() => <App />, root)); await flush();
  Array.from(root.querySelectorAll('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  const column = (tier: string) => root.querySelector(`.tier-column[data-tier="${tier}"]`)!;
  expect(column('A').textContent).toContain('Alpha');
  const voices = root.querySelector<HTMLSelectElement>('select[aria-label="Voices"]')!;
  voices.value = 'agents'; voices.dispatchEvent(new Event('change', { bubbles: true })); await flush(); await flush();
  expect(column('A').textContent).toContain('Alpha');
  expect(column('unplaced').textContent).not.toContain('Alpha');
});
