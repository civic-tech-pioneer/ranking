/** Regression: one unbroken title in Your order must fit a phone; design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, expect, test } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const css = readFileSync(`${process.cwd()}/src/styles.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(match => ({
  selectors: match[1].split(',').map(selector => selector.trim()), body: match[2],
}));
const LONG = 'Supercalifragilisticexpialidociousunbrokenentrytitleforphones';
const ITEM = 'local/ranking#subject.item:5';
const frame = {title:'What next?',criterion:'More useful now',open:true,'top-k':5,'comparer-profiles':[],'judge-profiles':[],'judge-voices':[],'muted-voices':[],archived:false};
const row = {subject:ITEM,title:LONG,'score-milli':4600,'own-score-milli':4600,comparisons:1,split:false,certainty:'likely'};
const standing = {...row,'strength-milli':500,'fused-milli':600,'tier-label':'','prior-milli':null,'prior-label':'','prior-source':'','low-milli':500,'high-milli':700,places:[{voice:'self',place:1,tier:''}]};
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); document.body.innerHTML = ''; });
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setTimeout(resolve, 0)); };

test('regress_S395_own_order_title_fits_phone', async () => {
  // F-ORD-4: a long title in the author's own order cannot widen the phone page.
  history.replaceState(null, '', '/?space=demo');
  const call = async (name: string) => ({ ok: name === 'api.list' ? [{id:'local/ranking#subject.ranking:1',space:'demo',creator:'self',frame,entries:1}] : name === 'api.entries' ? [{subject:ITEM,title:LONG,body:'',included:true}] : name === 'api.standings' ? [standing] : name === 'api.order' || name === 'api.top' ? [row] : name === 'api.own' ? [{subject:ITEM,place:1,'own-score-milli':4600}] : name === 'api.chosen-prior' ? 'none' : [] });
  Object.defineProperty(window, 'watane', { configurable: true, value: { call, on: () => {} } });
  const root = document.createElement('div'); document.body.append(root); dispose = render(() => <App />, root); await flush();
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('What next?'))!.click(); await flush();
  const heading = Array.from(root.querySelectorAll('.card h3')).filter(element => element.textContent === 'Your order').at(-1)!;
  const list = heading.nextElementSibling as HTMLElement;
  expect(list.textContent).toContain(LONG);
  const item = list.querySelector('li')!;
  const wraps = rules.some(rule => /overflow-wrap:\s*anywhere/.test(rule.body) && rule.selectors.some(selector => {
    try { return list.matches(selector) || item.matches(selector); } catch { return false; }
  }));
  expect(wraps).toBe(true);
});
