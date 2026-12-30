/** S337 owner links and column polish, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';

const frame = { title: 'What next?', criterion: 'More useful now', open: true, 'top-k': 5,
  'comparer-profiles': [], 'judge-profiles': [], 'judge-voices': [], 'muted-voices': [], archived: false };
const ranking = { id: 'local/ranking#subject.ranking:1', space: 'space & one', creator: 'self', frame, entries: 2 };
const standing = (subject: string, places: {voice:string;place:number;tier:string}[] = []) => ({ subject, title: subject, 'strength-milli': 500, 'score-milli': 600, comparisons: 2, split: false, certainty: 'likely', 'fused-milli': subject === 'entry:2' ? null : 640, 'tier-label': '', 'prior-milli': null, 'prior-label':'', 'prior-source':'', 'low-milli':500, 'high-milli':780, places });
const attitude = (subject:string, value:string, author='self', state='stated') => ({ id:`att:${subject}`, author, voice:'self', subject, value:Array.from(new TextEncoder().encode(value)), basis:'opinion', state, source:'test', seq:1 });
let dispose: (() => void) | undefined;
let eventHandler: ((event:{type:string})=>void) | undefined;
const flush = async () => { for (let i=0;i<5;i++) await new Promise(resolve=>setTimeout(resolve,0)); };
afterEach(() => { dispose?.(); dispose=undefined; document.body.innerHTML=''; vi.restoreAllMocks(); });
async function mount(prior='tiers') {
  history.replaceState(null, '', '/?space=space+%26+one');
  const rows = [attitude('pair:1','a'), attitude('entry:1','S'), attitude('entry:2',JSON.stringify({per_mille:500,label:'Half'})), attitude('pair:other','b','other'), attitude('pair:draft','a','self','draft')];
  const standings = [standing('entry:1',[{voice:'very long author label that needs a tooltip',place:1,tier:'S'},{voice:'second',place:1,tier:''},{voice:'third',place:1,tier:''}]),standing('entry:2',[{voice:'self',place:0,tier:''}])];
  const calls = vi.fn(async (name:string, args?:{target?:string}) => ({ok: name==='api.list' ? [ranking] : name==='api.entries' ? [{subject:'entry:1',title:'One',body:'',included:true},{subject:'entry:2',title:'Two',body:'',included:true}] : name==='api.standings' ? standings : name==='api.chosen-prior' ? prior : name==='api.entry-inspections' ? ['entry:1','entry:2'].map(entry => ({entry, rows:rows.filter(row => row.subject === entry)})) : name==='api.inspect' ? rows : name==='api.next-pairs' ? [] : name==='api.pending-drafts' ? [] : []}));
  Object.defineProperty(window,'watane',{configurable:true,value:{call:calls,on:(handler:typeof eventHandler)=>{eventHandler=handler;}}});
  const root=document.createElement('div');document.body.append(root); dispose=render(()=><App/>,root);await flush();
  (Array.from(root.querySelectorAll('button')).find(b=>b.textContent?.includes('What next?')) as HTMLButtonElement).click();await flush();
  return {root,calls};
}
test('s337_ac1_self_current_attitudes_link_to_exact_owner_row',async()=>{
  // F-PRF-3: self current rows link with the Attitudes owner-page query.
  const {root,calls}=await mount();
  (Array.from(root.querySelectorAll('button')).find(b=>b.textContent==='Your preferences') as HTMLButtonElement).click();await flush();
  const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('.retract-link'));
  expect(links.some(link=>link.href.includes('subject=pair%3A1')&&new URL(link.href).searchParams.get('kind')==='local/ranking#ranking.prefer'&&link.href.includes('space=space+%26+one'))).toBe(true);
  expect(links.some(link=>link.href.includes('subject=entry%3A1')&&new URL(link.href).searchParams.get('kind')==='local/ranking#ranking.tier')).toBe(true);
  expect(links.some(link=>link.href.includes('subject=entry%3A2')&&new URL(link.href).searchParams.get('kind')==='local/ranking#ranking.prior')).toBe(true);
  expect(links.some(link=>link.href.includes('pair%3Aother')||link.href.includes('pair%3Adraft'))).toBe(false);
  expect(root.querySelector('.tier-chip .retract-action')).not.toBeNull();
  eventHandler?.({type:'changed'});await flush();
  expect(calls.mock.calls.filter(call=>call[0]==='api.standings').length).toBeGreaterThan(1);
});
test('s337_ac2_author_polish_and_unplaced_group_entry',async()=>{
  // F-SHW-K3: long labels reveal full text, desktop hint appears, and unplaced entries are unnumbered.
  const {root}=await mount();
  expect(root.querySelector('.author-column h3')?.getAttribute('title')).toContain('very long author label');
  expect(root.querySelector('.author-scroll-hint')?.classList.contains('many-authors')).toBe(true);
  expect(root.querySelector('.group-rail [data-subject="entry:2"]')?.textContent?.trim()).toBe('entry:2');
  expect(root.querySelector('.group-column h3')?.textContent).toBe('The group order');
});

test('s341_ac1_inspection_link_is_first_and_names_preference',async()=>{
 const {root}=await mount();
 Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent==='Your preferences')!.click();await flush();
 const card=Array.from(root.querySelectorAll('.card')).find(node=>node.querySelector('h2')?.textContent==='Inspection')!;
 const link=Array.from(card.querySelectorAll<HTMLAnchorElement>('.inspection-subject .retract-link')).find(link=>link.href.includes('pair%3A1'))!;
 expect(link.closest('td')).toBe(link.closest('tr')?.firstElementChild);
 expect(link.getAttribute('aria-label')).toContain('your preference');
 expect(link.textContent).toBe('Retract');
 expect(link.classList.contains('quiet')).toBe(true);
 expect(card.textContent).toContain('Read history on Attitudes; retract with the Retract link under your attitude.');
 // S379 #66 P2.8: the card's button reads history; the per-row link is the way to retract.
 expect(Array.from(card.querySelectorAll('button'),button=>button.textContent)).toEqual(['Read history on Attitudes']);
});
test('s341_ac2_unplaced_author_chip_is_explicit',async()=>{
 const {root}=await mount();
 expect(root.querySelector('[data-ladder-subject="entry:2"] .places')?.textContent).toBe('you: unplaced');
});
