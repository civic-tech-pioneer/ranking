/** S484 answered-pair width guard, owned by design/TECHNICAL.md section 6. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buttonDeclarations, rule as cssRule, values } from './cssDeclarations';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const rule = (selector: string) => cssRule(css, selector);

test('ac1_answered_pair_long_title_fits_phone', () => {
  // F-APP-K3: the button's 60-character title must break inside a 375 px card.
  expect(values(css, '.answered-pair', 'max-width')).toEqual(['100%']);
  expect(values(css, '.answered-pair', 'overflow-wrap')).toEqual(['anywhere']);
});

test('s488_ac1_answered_pair_button_has_no_nowrap_rule', () => {
  // F-APP-K3: a later matching button rule must not undo the phone width fix.
  const bodies = buttonDeclarations(css);
  expect(bodies.length).toBeGreaterThan(0);
  for (const body of bodies) expect(body).not.toMatch(/white-space\s*:\s*(?:nowrap|pre)\b|text-wrap(?:-mode)?\s*:\s*nowrap/i);
  expect(values(css, '.answered-pair', 'white-space')).toEqual(['normal']);
});
