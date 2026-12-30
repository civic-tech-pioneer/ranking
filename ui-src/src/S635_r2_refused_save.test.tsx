/** S635 round 2 refused save regression, design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
const flush = async () => { for (let i=0;i<12;i++) await new Promise(resolve => setTimeout(resolve,0)); };
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); dispose=undefined; document.body.innerHTML=''; });
const frame = { title:'Board', criterion:'P', open:true, 'top-k':2, 'comparer-profiles':[], 'judge-profiles':[], 'judge-voices':[], 'muted-voices':[], archived:false };
const standing = (subject:string) => ({ subject, title:subject, 'fused-milli':500, 'tier-label':'', 'strength-milli':500, 'prior-milli':null, comparisons:0, split:false, certainty:'likely', 'low-milli':0, 'high-milli':1000, places:[] });
test.each(['state_unavailable', 'storage_failed'])('validator_s635_r2_refused_tier_save_%s_does_not_read_as_view_only', async code => {
  const calls = vi.fn(async (name: string, _args?: unknown) => {
    if (name === 'api.tier-as') return { err: code };
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: 'tiers' };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  root.querySelector<HTMLButtonElement>('.tier-board button')!.click(); await flush();
  expect(root.querySelector('.tier-board')!.textContent).not.toContain('The view could not refresh.');
});

test.each(['tier', 'prior', 'pin', 'comparison'] as const)('s635_r2_%s_refused_save_says_not_saved_and_does_not_refresh', async kind => {
  const actionName = { tier: 'api.tier-as', prior: 'api.prior-as', pin: 'api.pin-as', comparison: 'api.prefer-as' }[kind];
  const calls = vi.fn(async (name: string, _args?: unknown) => {
    if (name === actionName) return { err: 'storage_failed' };
    if (name === 'api.list') return { ok: [{ id: 'local/ranking#subject.ranking:1', space: 'default', creator: 'self', frame, entries: 2 }] };
    if (name === 'api.entries') return { ok: ['a', 'b'].map(subject => ({ subject, title: subject, body: '', included: true })) };
    if (name === 'api.standings') return { ok: ['a', 'b'].map(standing) };
    if (name === 'api.chosen-prior') return { ok: kind === 'tier' ? 'tiers' : kind === 'prior' ? 'stated' : 'none' };
    if (name === 'api.next-pairs') return { ok: [{ id: 'pair:1', a: 'a', b: 'b', need: 'cover', reason: '', priority: 1 }] };
    if (name === 'api.entry-inspections') return { ok: ['a', 'b'].map(entry => ({ entry, rows: [] })) };
    return { ok: [] };
  });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call: calls, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root);
  dispose = render(() => <App />, root); await flush();
  root.querySelector<HTMLButtonElement>('.sidebar button')!.click(); await flush();
  calls.mockClear();
  if (kind === 'tier') root.querySelector<HTMLButtonElement>('.tier-board button')!.click();
  if (kind === 'prior') {
    const number = root.querySelector<HTMLInputElement>('.prior-row input[type="number"]')!;
    number.value = '725'; number.dispatchEvent(new Event('input', { bubbles: true }));
    const label = root.querySelector<HTMLInputElement>('.prior-row input:not([type="number"])')!;
    label.value = 'Mine'; label.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLButtonElement>('.prior-row button')!.click();
  }
  if (kind === 'pin') root.querySelector<HTMLButtonElement>('.standings .pin-action')!.click();
  if (kind === 'comparison') root.querySelector<HTMLButtonElement>('.compare .pair button')!.click();
  await flush();
  expect(calls.mock.calls.some(([name]) => name === actionName)).toBe(true);
  const message = kind === 'tier' ? root.querySelector('.tier-board [role="alert"]')?.textContent
    : kind === 'prior' ? root.querySelector('.prior-row [role="alert"]')?.textContent
      : root.querySelector(kind === 'pin' ? '.standings [role="alert"]' : '.compare [role="alert"]')?.textContent;
  expect(message).toContain('Not saved: storage was unavailable. Try again.');
  expect(calls.mock.calls.filter(([name]) => name === 'api.entry-inspections')).toHaveLength(0);
});
