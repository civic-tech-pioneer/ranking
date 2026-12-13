/** CSS declarations for page regression tests, owned by design/TECHNICAL.md section 6. */
type Rule = { selectors: string[]; body: string };

const rules = (css: string): Rule[] => {
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@[^{};]*\{/g, '');
  return [...flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(match => ({
    selectors: match[1].split(',').map(selector => selector.trim()), body: match[2],
  }));
};

export const declarations = (css: string, selector: string): string[] =>
  rules(css).filter(rule => rule.selectors.includes(selector)).map(rule => rule.body);

export const rule = (css: string, selector: string): string => declarations(css, selector).join(';');

const bodyValues = (bodies: string[], property: string): string[] =>
  bodies.flatMap(body => body.split(';').flatMap(declaration => {
    const colon = declaration.indexOf(':');
    return colon >= 0 && declaration.slice(0, colon).trim().toLowerCase() === property
      ? [declaration.slice(colon + 1).trim().toLowerCase()] : [];
  }));

export const values = (css: string, selector: string, property: string): string[] =>
  bodyValues(declarations(css, selector), property);

export const subjectValues = (css: string, className: string, property: string): string[] => {
  const own = new RegExp(`\\.${className}(?![\\w-])`);
  return bodyValues(rules(css).filter(rule => rule.selectors
    .some(selector => own.test(selector.split(/[\s>+~]+/).pop() ?? ''))).map(rule => rule.body), property);
};

export const buttonDeclarations = (css: string): string[] => rules(css)
  .filter(rule => rule.selectors.some(selector => {
    const target = selector.split(/[\s>+~]+/).pop() ?? '';
    return /^(?:button|\.answered-pair|\.quiet)(?![\w-])/.test(target);
  }))
  .map(rule => rule.body);

export const buttonValues = (css: string, property: string): string[] =>
  bodyValues(buttonDeclarations(css), property);
