/** S484 answered-pair width guard, owned by design/TECHNICAL.md section 6. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
  .filter(match => match[1].split(',').some(part => part.trim() === selector))
  .map(match => match[2]).join(';');

test('ac1_answered_pair_long_title_fits_phone', () => {
  // F-APP-K3: the button's 60-character title must break inside a 375 px card.
  expect(rule('.answered-pair')).toMatch(/max-width:\s*100%/);
  expect(rule('.answered-pair')).toMatch(/overflow-wrap:\s*anywhere/);
});

test('s488_ac1_answered_pair_button_has_no_nowrap_rule', () => {
  // F-APP-K3: a later matching button rule must not undo the phone width fix.
  const declarations = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter(match => match[1].split(',').some(part =>
      /(?:^|[\s>+~])button\b|\.(?:answered-pair|quiet)\b/.test(part.trim())))
    .map(match => match[2]);
  expect(declarations.length).toBeGreaterThan(0);
  expect(declarations.every(body => !/white-space:\s*nowrap\b/.test(body))).toBe(true);
});
