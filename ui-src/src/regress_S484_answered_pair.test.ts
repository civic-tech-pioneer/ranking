/** S484 answered-pair width guard, owned by design/TECHNICAL.md section 6. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buttonDeclarations, buttonValues, rule as cssRule, subjectValues, values } from './cssDeclarations';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const rule = (selector: string) => cssRule(css, selector);

test('ac1_answered_pair_long_title_fits_phone', () => {
  // F-APP-K3: the button's 60-character title must break inside a 375 px card.
  expect(subjectValues(css, 'answered-pair', 'max-width')).toEqual(['100%']);
  expect(subjectValues(css, 'answered-pair', 'overflow-wrap')).toEqual(['anywhere']);
  expect(buttonValues(css, 'max-width')).toEqual(['100%']);
  expect(buttonValues(css, 'overflow-wrap')).toEqual(['anywhere']);
});

test('s488_ac1_answered_pair_button_has_no_nowrap_rule', () => {
  // F-APP-K3: a later matching button rule must not undo the phone width fix.
  const bodies = buttonDeclarations(css);
  expect(bodies.length).toBeGreaterThan(0);
  const keepsOneLine = (value: string) => {
    const plain = value.replace(/\s*!important\s*$/i, '').trim();
    return plain === 'pre' || plain.split(/\s+/).includes('nowrap');
  };
  for (const body of bodies) {
    for (const match of body.matchAll(/(?:^|;)\s*(?:white-space|text-wrap(?:-mode)?)\s*:\s*([^;]+)/gi)) {
      expect(keepsOneLine(match[1].trim().toLowerCase()), `${body}: ${match[1]}`).toBe(false);
    }
  }
  expect(values(css, '.answered-pair', 'white-space')).toEqual(['normal']);
});
