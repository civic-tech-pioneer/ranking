/** Comparison URL layout guard for design/TECHNICAL.md section 6. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (sel: string) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(m => m[1].split(',').map(s => s.trim()).includes(sel)).map(m => m[2]).join(';');
test('regress_S337_pair_url_cannot_widen_card', () => {
  // F-SHW-K2: a URL may wrap inside a 375 px comparison card.
  expect(rule('.pair')).toMatch(/grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  expect(rule('.pair-body')).not.toMatch(/overflow-x:\s*hidden/);
  expect(rule('.pair-body')).toMatch(/overflow-wrap:\s*break-word/);
  expect(rule('.pair-body')).toMatch(/white-space:\s*pre-wrap/);
  expect(rule('.pair-body')).not.toMatch(/word-break:\s*break-all/);
});

test('regress_S341_three_author_hint_is_visible_on_desktop', () => {
  expect(rule('.author-scroll-hint.many-authors')).toMatch(/display:\s*block/);
});

test('s341_ac3_long_single_word_title_stays_in_button', () => {
  expect(rule('.pair strong')).toMatch(/overflow-wrap:\s*anywhere/);
  expect(rule('.pair strong')).toMatch(/max-width:\s*100%/);
});
test('s346_ac3_entry_and_ladder_titles_fit_phone_cards', () => {
  // F-APP-K3, F-SHW-K1: one unbroken title cannot set the page's minimum width.
  expect(rule('.entries li .kit-subject')).toMatch(/min-width:\s*0/);
  expect(rule('.entries li .kit-subject')).toMatch(/overflow-wrap:\s*anywhere/);
  expect(rule('.standings .ladder-toggle')).toMatch(/overflow-wrap:\s*anywhere/);
  expect(rule('.standings .ladder-toggle')).toMatch(/max-width:\s*100%/);
});
test('s347_ac1_prior_editors_wrap_unbroken_titles_at_phone_width', () => {
  // F-APP-K3, F-SHW-K5: both prior modes share the narrow card width.
  expect(rule('.tier-board')).toMatch(/minmax\(min\(120px,\s*100%\),\s*1fr\)/);
  for (const selector of ['.tier-board', '.tier-column', '.tier-chip', '.prior-row', '.prior-row label']) {
    expect(rule(selector), selector).toMatch(/min-width:\s*0/);
  }
  for (const selector of ['.tier-chip span:first-child', '.prior-row strong', '.prior-row .hint']) {
    expect(rule(selector), selector).toMatch(/min-width:\s*0/);
    expect(rule(selector), selector).toMatch(/overflow-wrap:\s*anywhere/);
  }
});
test('regress_S347_tier_chip_track_shrinks_below_retract_link', () => {
  const linkNowrap = /white-space:\s*nowrap/.test(rule('.retract-link')) && !/white-space:\s*normal/.test(rule('.tier-chip .retract-link'));
  const trackShrinks = /grid-template-columns:\s*minmax\(0,\s*1fr\)/.test(rule('.tier-chip'));
  expect(!linkNowrap || trackShrinks).toBe(true);
});
test('s347_ac2_last_pair_body_white_space_stays_pre_wrap', () => {
  // F-SHW-K2: later rules must not silently override the URL wrapping rule.
  const declarations = [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)]
    .filter(match => match[1].trim().split(',').some(selector => selector.trim().endsWith('.pair-body')))
    .flatMap(match => [...match[2].matchAll(/white-space:\s*([^;\s]+)/g)].map(value => value[1]));
  expect(declarations.length).toBeGreaterThan(0);
  expect(declarations.every(value => value === 'pre-wrap')).toBe(true);
});
