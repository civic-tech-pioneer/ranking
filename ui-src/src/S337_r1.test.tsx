/** Round 1 regression checks for owner links and author headings, owned by design/TECHNICAL.md section 6. */
// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'solid-js/web';
import App from './App';
const ITEM = 'local/ranking#subject.item:5';
const OTHER = 'local/ranking#subject.item:7';
const ENTRY = 'local/ranking#subject.entry:6';
const frame = {title:'What next?',criterion:'More useful now',open:true,'top-k':5,'comparer-profiles':[],'judge-profiles':[],'judge-voices':[],'muted-voices':[],archived:false};
const att = (value:string) => ({id:'att:1',author:'self',voice:'self',subject:ENTRY,value:Array.from(new TextEncoder().encode(value)),basis:'opinion',state:'stated',source:'test',seq:1});
const standing = (subject:string) => ({subject,title:subject,'strength-milli':500,'score-milli':600,comparisons:1,split:false,certainty:'likely','fused-milli':600,'tier-label':'S','prior-milli':1000,'prior-label':'S','prior-source':'test','low-milli':500,'high-milli':700,places:[{voice:'self',place:1,tier:'S'},{voice:'agent:local/ranking/comparer-careful/careful',place:1,tier:''}]});
let dispose:(()=>void)|undefined;
let handler:((event:{type:string})=>void)|undefined;
let currentRows:ReturnType<typeof att>[]=[];
const flush=async()=>{for(let i=0;i<6;i++)await new Promise(resolve=>setTimeout(resolve,0));};
afterEach(()=>{dispose?.();dispose=undefined;document.body.innerHTML='';vi.restoreAllMocks();});
async function mount(prior:string, rows:ReturnType<typeof att>[]) {
 currentRows=rows;
 history.replaceState(null,'','/?space=demo');
 const calls=vi.fn(async(name:string,args?:{target?:string})=>({ok:name==='api.list'?[{id:'rank:1',space:'demo',creator:'self',frame,entries:2}]:name==='api.entries'?[{subject:ITEM,title:'Bug A',body:'',included:true},{subject:OTHER,title:'Bug B',body:'',included:true}]:name==='api.standings'?[standing(ITEM),standing(OTHER)]:name==='api.chosen-prior'?prior:name==='api.inspect'?currentRows:name==='api.next-pairs'?[]:name==='api.pending-drafts'?[]:[]}));
 Object.defineProperty(window,'watane',{configurable:true,value:{call:calls,on:(fn:typeof handler)=>{handler=fn;}}});
 const root=document.createElement('div');document.body.append(root);dispose=render(()=><App/>,root);await flush();
 Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent?.includes('What next?'))!.click();await flush();
 return root;
}
test('regress_S337_tier_board_links_own_tier_on_entry_subject',async()=>{
 const root=await mount('tiers',[att('S')]);
 const link=root.querySelector<HTMLAnchorElement>('.tier-chip .retract-link');
 expect(link).not.toBeNull();
 expect(new URL(link!.href).searchParams.get('subject')).toBe(ENTRY);
});
test('regress_S337_stated_prior_row_links_own_prior_on_entry_subject',async()=>{
 const root=await mount('stated',[att(JSON.stringify({per_mille:1000,label:'S'}))]);
 const link=root.querySelector<HTMLAnchorElement>('.prior-row .retract-link');
 expect(link).not.toBeNull();
 expect(new URL(link!.href).searchParams.get('subject')).toBe(ENTRY);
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
