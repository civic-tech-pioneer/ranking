/** Comparison URL layout guard for design/TECHNICAL.md section 6. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { rule as cssRule, subjectValues, values as cssValues } from './cssDeclarations';
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const rule = (selector: string) => cssRule(css, selector);
const values = (selector: string, property: string) => selector === '.pair-body'
  ? subjectValues(css, 'pair-body', property) : cssValues(css, selector, property);
test('regress_S337_pair_url_cannot_widen_card', () => {
  // F-SHW-K2: a URL may wrap inside a 375 px comparison card.
  expect(rule('.pair')).toMatch(/grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  expect(values('.pair-body', 'overflow-x')).not.toContain('hidden');
  expect(values('.pair-body', 'overflow-wrap')).toEqual(['break-word']);
  expect(values('.pair-body', 'word-wrap')).toEqual([]);
  expect(values('.pair-body', 'white-space')).toEqual(['pre-wrap']);
  expect(values('.pair-body', 'word-break')).toEqual(['normal']);
});

test('regress_S341_three_author_hint_is_visible_on_desktop', () => {
  expect(rule('.author-scroll-hint.many-authors')).toMatch(/display:\s*block/);
});

test('s341_ac3_long_single_word_title_stays_in_button', () => {
  expect(values('.pair strong', 'overflow-wrap')).toEqual(['anywhere']);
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
  expect(values('.pair-body', 'white-space')).toEqual(['pre-wrap']);
});
