"""Capture S650's changed page sections at the two review widths."""
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
MOCK = r"""
window.watane = {
  on() {},
  async call(name, args) {
    const owner = 'publisher/ranking';
    const id = `${owner}#subject.ranking:1`;
    const frame = {title:'A shared order',criterion:'Which change helps most?',open:true,'top-k':5,
      'comparer-profiles':['careful'],'judge-profiles':['craft'],
      'judge-voices':['agent:publisher/ranking/for:local/triage'],
      'muted-voices':[],archived:false};
    if (name === 'api.list') return {ok:[{id,space:'default',creator:'self',frame,entries:2}]};
    if (name === 'api.role-voice') return {ok:`agent:${owner}/${args.role}/${args.profile}`};
    if (name === 'api.entries') return {ok:[
      {subject:`${owner}#subject.entry:1`,title:'Safer crossings',body:'',included:true},
      {subject:`${owner}#subject.entry:2`,title:'Shaded bus stops',body:'',included:true}]};
    const prior = {id:'attitude:1',author:'self',voice:'self',subject:`${owner}#subject.entry:1`,
      value:Array.from(new TextEncoder().encode(JSON.stringify({per_mille:850,label:'urgent',source:'publisher/ranking page'}))),
      basis:'opinion',state:'stated',source:'publisher/ranking page',seq:1};
    if (name === 'api.entry-inspections') return {ok:[
      {entry:`${owner}#subject.entry:1`,rows:[prior]},
      {entry:`${owner}#subject.entry:2`,rows:[]}]};
    if (name === 'api.inspect') return {ok:args.target === 'self' ? [prior] : []};
    if (name === 'api.agent-voices') return {ok:['agent:publisher/ranking/for:local/triage']};
    if (name === 'api.chosen-prior') return {ok:'stated'};
    if (name === 'api.standings') return {ok:[
      {subject:`${owner}#subject.entry:1`,title:'Safer crossings','fused-milli':850,'tier-label':'',
       'strength-milli':700,'prior-milli':850,'prior-label':'urgent','prior-source':'publisher/ranking page',
       comparisons:1,split:false,certainty:'likely','low-milli':700,'high-milli':900,places:[{voice:'self',place:1,tier:''}]},
      {subject:`${owner}#subject.entry:2`,title:'Shaded bus stops','fused-milli':650,'tier-label':'',
       'strength-milli':650,'prior-milli':null,'prior-label':'','prior-source':'',
       comparisons:0,split:false,certainty:'likely','low-milli':500,'high-milli':800,places:[]} ]};
    if (name === 'api.view-version') return {ok:{mark:'1','unreadable-kinds':[]}};
    if (name === 'api.run-demo') return {err:'live_attitudes_present'};
    if (name === 'api.demo-pair') return {ok:`${owner}#subject.pair:9`};
    return {ok:[]};
  }
};
"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for width in (375, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 850}, device_scale_factor=1)
        page.route('**/watane.js', lambda route: route.fulfill(status=200, body=''))
        page.add_init_script(MOCK)
        page.goto('http://127.0.0.1:8765/', wait_until='networkidle')
        page.get_by_role('button', name='A shared order').click()
        page.get_by_text('agent:publisher/ranking/comparer-careful/careful').first.wait_for()
        for label, selector in {
            'frame-voices': 'section.card:has(.mod-agent-voices)',
            'agents': 'section.card:has(h2:text-is("Agents"))',
            'inspect-voice': 'section.card:has(h2:text-is("Inspect a voice"))',
            'stated-priors': 'section.card:has(h2:text-is("Stated priors"))',
        }.items():
            page.locator(selector).screenshot(path=str(HERE / f'S650-{label}-{width}.png'))
        page.get_by_role('button', name='Your preferences').click()
        page.locator('section.card:has(h2:text-is("Inspection"))').screenshot(
            path=str(HERE / f'S650-inspection-{width}.png'))
        page.get_by_role('button', name='Rank fifteen films · demo').click()
        page.get_by_role('link', name='Download demo cassette').wait_for()
        page.locator('main').screenshot(path=str(HERE / f'S650-demo-cassette-{width}.png'))
        page.close()
    browser.close()
