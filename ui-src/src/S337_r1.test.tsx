/** Round 1 regression checks for owner links and author headings, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App, { voiceLabel } from './App';
const ITEM = 'local/ranking#subject.item:5';
const OTHER = 'local/ranking#subject.item:7';
const ENTRY = 'local/ranking#subject.entry:6';
const frame = {title:'What next?',criterion:'More useful now',open:true,'top-k':5,'comparer-profiles':['careful'],'judge-profiles':[],'judge-voices':[],'muted-voices':[],archived:false};
const att = (value:string) => ({id:'att:1',author:'self',voice:'self',subject:ENTRY,value:Array.from(new TextEncoder().encode(value)),basis:'opinion',state:'stated',source:'test',seq:1});
const standing = (subject:string) => ({subject,title:subject,'strength-milli':500,'score-milli':600,comparisons:1,split:false,certainty:'likely','fused-milli':600,'tier-label':'S','prior-milli':1000,'prior-label':'S','prior-source':'test','low-milli':500,'high-milli':700,places:[{voice:'self',place:1,tier:'S'},{voice:'agent:local/ranking/comparer-careful/careful',place:1,tier:''}]});
let dispose:(()=>void)|undefined;
let handler:((event:{type:string})=>void)|undefined;
let currentRows:ReturnType<typeof att>[]=[];
let calls:ReturnType<typeof vi.fn>;
const flush=async()=>{for(let i=0;i<6;i++)await new Promise(resolve=>setTimeout(resolve,0));};
afterEach(()=>{dispose?.();dispose=undefined;document.body.innerHTML='';vi.restoreAllMocks();});
async function mount(prior:string, rows:ReturnType<typeof att>[]) {
 currentRows=rows;
 history.replaceState(null,'','/?space=demo');
 calls=vi.fn(async(name:string,args?:{target?:string})=>({ok:name==='api.role-voice'?'agent:local/ranking/comparer-careful/careful':name==='api.list'?[{id:'local/ranking#subject.ranking:1',space:'demo',creator:'self',frame,entries:2}]:name==='api.entries'?[{subject:ITEM,title:'Bug A',body:'',included:true},{subject:OTHER,title:'Bug B',body:'',included:true}]:name==='api.standings'?[standing(ITEM),standing(OTHER)]:name==='api.chosen-prior'?prior:name==='api.entry-inspections'?[{entry:ITEM,rows:currentRows},{entry:OTHER,rows:[]}]:name==='api.inspect'?(args?.target?.startsWith('agent:')?[]:currentRows):name==='api.next-pairs'?[]:name==='api.pending-drafts'?[]:[]}));
 Object.defineProperty(window,'watane',{configurable:true,value:{call:calls,on:(fn:typeof handler)=>{handler=fn;}}});
 const root=document.createElement('div');document.body.append(root);dispose=render(()=><App/>,root);await flush();
 Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent?.includes('What next?'))!.click();await flush();
 return root;
}
test('s627_tier_board_retracts_own_tier_on_entry_subject',async()=>{
 const root=await mount('tiers',[att('S')]);
 const button=root.querySelector<HTMLButtonElement>('.tier-chip .retract-action');
 expect(button).not.toBeNull(); button!.click(); await flush();
 expect(calls.mock.calls.find(call=>call[0]==='api.retract-as')?.[1]).toEqual({ranking:'local/ranking#subject.ranking:1',a:ITEM,b:null,kind:'tier',voice:'self'});
});
test('s627_r1_agent_statement_has_no_person_retract_button',async()=>{
 const root=await mount('tiers',[{...att('S'),voice:'agent:local/ranking/for:local/triage'}]);
 expect(root.querySelector('.tier-chip .retract-action')).toBeNull();
});
test('s627_r1_mod_agent_voice_has_a_readable_label',()=>{
 expect(voiceLabel('agent:local/ranking/for:local/triage')).toBe('local/triage, agent');
});
test('s627_prior_row_retracts_own_prior_on_entry_subject',async()=>{
 const root=await mount('stated',[att(JSON.stringify({per_mille:1000,label:'S'}))]);
 const button=root.querySelector<HTMLButtonElement>('.prior-row .retract-action');
 expect(button).not.toBeNull(); button!.click(); await flush();
 expect(calls.mock.calls.find(call=>call[0]==='api.retract-as')?.[1]).toEqual({ranking:'local/ranking#subject.ranking:1',a:ITEM,b:null,kind:'prior',voice:'self'});
});
test('regress_S337_author_column_headings_are_sentences',async()=>{
 const root=await mount('tiers',[]);
 const headings=Array.from(root.querySelectorAll('.author-column h3'),h=>h.textContent);
 expect(headings).not.toContain('you order');
 expect(headings).toContain('Your order');
});
test('regress_S337_inspection_forgets_retracted_link_on_changed',async()=>{
 const root=await mount('tiers',[att('S')]);
 Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent==='Your preferences')!.click();await flush();
 expect(root.querySelector('.card:last-child .retract-link')).not.toBeNull();
 currentRows=[];handler?.({type:'changed'});await flush();
 expect(root.querySelector('.card:last-child .retract-link')).toBeNull();
});
test('regress_S337_link_uses_selected_space_and_names_its_action',async()=>{
 const root=await mount('tiers',[att('S')]);
 const space=root.querySelector<HTMLInputElement>('.toolbar input')!;
 space.value='another space';space.dispatchEvent(new Event('input',{bubbles:true}));
 Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent==='Your preferences')!.click();await flush();
 const link=root.querySelector<HTMLAnchorElement>('.card:last-child .retract-link')!;
 expect(new URL(link.href).searchParams.get('space')).toBe('demo');
 expect(link.getAttribute('aria-label')).toContain('tier');
 expect(Array.from(root.querySelectorAll('.card')).find(card=>card.querySelector('h2')?.textContent==='Pending drafts')).toBeUndefined();
});
test('regress_S337_two_authors_have_mobile_only_scroll_hint',async()=>{
 const root=await mount('tiers',[]);
 expect(root.querySelector('.author-scroll-hint')).not.toBeNull();
 expect(root.querySelector('.author-scroll-hint')?.classList.contains('many-authors')).toBe(false);
});

test('regress_S341_tier_board_ignores_own_prior',async()=>{
 const root=await mount('tiers',[att(JSON.stringify({per_mille:1000,label:'S'}))]);
 expect(root.querySelector('.tier-chip .retract-action')).toBeNull();
});
test('s627_board_and_prior_retractions_keep_selected_ranking',async()=>{
 for(const [prior,value,selector,kind] of [['tiers','S','.tier-chip .retract-action','tier'],['stated',JSON.stringify({per_mille:1000,label:'S'}),'.prior-row .retract-action','prior']]) {
  const root=await mount(prior,[att(value)]);
  const space=root.querySelector<HTMLInputElement>('.toolbar input')!;
  space.value='another space';space.dispatchEvent(new Event('input',{bubbles:true}));
  root.querySelector<HTMLButtonElement>(selector)!.click(); await flush();
  expect(calls.mock.calls.find(call=>call[0]==='api.retract-as')?.[1]).toMatchObject({ranking:'local/ranking#subject.ranking:1',a:ITEM,b:null,kind});
  dispose?.();dispose=undefined;document.body.innerHTML='';
 }
});
test('s346_ac3_tier_and_prior_inspection_links_name_the_action',async()=>{
 for(const [prior,value,name] of [['tiers','S','Retract your tier for Bug A on Attitudes'],['stated',JSON.stringify({per_mille:1000,label:'S'}),'Retract your prior for Bug A on Attitudes']]) {
  const root=await mount(prior,[att(value)]);
  Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent==='Your preferences')!.click();await flush();
  expect(root.querySelector('.card:last-child .retract-link')?.getAttribute('aria-label')).toBe(name);
  dispose?.();dispose=undefined;document.body.innerHTML='';
 }
});
test('s347_ac4_inspection_guidance_matches_target_voice',async()=>{
 const root=await mount('tiers',[att('S')]);
 const agent='agent:local/ranking/comparer-careful/careful';
 const agentButton=Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent===voiceLabel(agent));
 expect(agentButton).toBeDefined();
 agentButton!.click();await flush();
 const card=Array.from(root.querySelectorAll('.card')).find(c=>c.querySelector('h2')?.textContent==='Inspection')!;
 expect(card.querySelector('h2 + p')?.textContent).toBe('comparer-careful');
 expect(card.textContent).not.toContain('retract with the Retract link');
 Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent==='Your preferences')!.click();await flush();
 expect(card.querySelector('h2 + p')?.textContent).toBe('you');
 expect(card.textContent).toContain('retract with the Retract link');
 currentRows=[];handler?.({type:'changed'});await flush();
 expect(card.textContent).toContain('No preferences yet.');
 expect(card.textContent).not.toContain('retract with the Retract link');
});
