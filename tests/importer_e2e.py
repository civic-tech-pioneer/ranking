"""Exercise C3 import and C6 re-emit with real attitudes, independent of role sessions."""
import json
from pathlib import Path
import tempfile
import role_e2e as r


def main():
    with tempfile.TemporaryDirectory(prefix='s249-importer-') as directory:
        tmp = Path(directory)
        preview = None
        r.command('git', 'clone', '--quiet', '--depth', '1', '--branch', 'main', r.ATTITUDES_REPO,
                  str(tmp / 'source-attitudes'))
        r.command('git', 'clone', '--quiet', '--depth', '1', r.MOCK_REPO,
                  str(tmp / 'source-agent'))
        r.copy_mod(r.ROOT, tmp / 'ranking')
        r.copy_mod(r.ROOT / 'tests/fixtures/consumer', tmp / 'consumer')
        r.copy_mod(tmp / 'source-attitudes', tmp / 'attitudes')
        r.copy_mod(tmp / 'source-agent/mock', tmp / 'agent')
        (tmp / 'attitudes/.watane-dev.json').write_text(json.dumps({'local_providers': {'agent': str(tmp / 'agent')}}))
        (tmp / 'ranking/.watane-dev.json').write_text(json.dumps({'local_providers': {'attitudes': str(tmp / 'attitudes')}}))
        (tmp / 'consumer/.watane-dev.json').write_text(json.dumps({'local_providers': {'ranking': str(tmp / 'ranking')}}))
        try:
            preview = json.loads(r.command('watane-dev', 'serve', '--json', '--dir', str(tmp / 'consumer')).splitlines()[-1])['result']
            lens = {'voices': [], 'basis': 'both', 'weights': []}
            r.page(preview, 'ranking', 'api.list', {'space': r.SPACE})
            r.page(preview, 'attitudes', 'owner.approve', {'space': r.SPACE, 'identity': r.IDENTITY,
                'reads': r.KINDS, 'writes': r.KINDS})
            frame = {'title':'Importer contract','criterion':'Which comes first?','open':True,'top-k':1,
                'comparer-profiles':['careful','quick'],'judge-profiles':[],'judge-voices':[],'muted-voices':[],'archived':False}
            ranking = r.page(preview, 'ranking', 'api.open-ranking', {'space':r.SPACE,'frame':frame})
            external = r.page(preview, 'attitudes', 'api.subject', {'space':r.SPACE,'kind':r.KINDS[1],
                'title':'External entry','body':'From the importing mod','refs':[]})
            assert r.mcp(preview, 'add-subject', {'ranking':ranking,'subject':external}) is True
            assert external in [row['subject'] for row in r.page(preview, 'ranking', 'api.entries', {'ranking':ranking})]
            other = r.page(preview, 'ranking', 'api.create-entry', {'ranking':ranking,
                'title':'Local entry','body':'','link':''})
            assert {external, other} == {row['subject'] for row in r.page(preview, 'ranking', 'api.entries', {'ranking':ranking})}
            draft = r.page(preview, 'ranking', 'api.prefer', {'ranking':ranking,
                'a':external,'b':other,'choice':'a','basis':'opinion','mode':'draft'})
            pair_subject = next(row['subject'] for row in r.page(preview, 'attitudes', 'api.drafts', {'space':r.SPACE}) if row['id'] == draft)
            before = r.mcp(preview, 'changed-count', {})
            r.page(preview, 'attitudes', 'owner.confirm', {'space':r.SPACE,
                'decisions':[{'id':draft,'action':'confirm','value':None}]})
            assert r.mcp(preview, 'changed-count', {}) > before
            assert r.page(preview, 'ranking', 'api.order', {'ranking':ranking,'lens':lens})
            for first, second in ((other, external), (external, other)):
                replacement = r.page(preview, 'ranking', 'api.prefer', {'ranking':ranking,
                    'a':first,'b':second,'choice':'a','basis':'opinion','mode':'draft'})
                r.page(preview, 'attitudes', 'owner.confirm', {'space':r.SPACE,
                    'decisions':[{'id':replacement,'action':'confirm','value':None}]})
                latest = r.page(preview, 'attitudes', 'api.current', {'space':r.SPACE,
                    'kinds':[r.KINDS[6]],'subjects':[pair_subject]})
                # F-PRF-2: either display order replaces the same pair's current judgment.
                assert latest[0]['value'] == ([97] if first == min(external, other) else [98]), latest
            before_retraction = r.mcp(preview, 'changed-count', {})
            r.page(preview, 'attitudes', 'api.retract', {'space':r.SPACE, 'subject':pair_subject,
                'kind':r.KINDS[6], 'voice':'self'})
            assert r.mcp(preview, 'changed-count', {}) > before_retraction, (
                'order changed after a retraction, but importers got no order-changed')
            films = [external, other]
            for i in range(13):
                films.append(r.page(preview, 'ranking', 'api.create-entry', {'ranking':ranking,
                    'title':f'Film {i:02}','body':'','link':''}))
            drafts = []
            for i in range(15):
                for j in range(i + 1, 15):
                    drafts.append(r.page(preview, 'ranking', 'api.prefer', {'ranking':ranking,
                        'a':films[i],'b':films[j],'choice':'a','basis':'opinion','mode':'draft'}))
            assert len(drafts) == 105
            pending = {row['id']:row for row in r.page(preview, 'attitudes', 'api.drafts', {'space':r.SPACE})}
            r.page(preview, 'attitudes', 'owner.confirm', {'space':r.SPACE,
                'decisions':[{'id':draft,'action':'confirm','value':None} for draft in drafts[::3]]})
            r.page(preview, 'attitudes', 'owner.demo-space', {'space':r.SPACE,'enabled':True})
            for profile in ('careful', 'quick'):
                r.page(preview, 'attitudes', 'owner.enable-role', {'space':r.SPACE,
                    'identity':r.IDENTITY,'name':f'comparer-{profile}','enabled':True})
            for offset, profile in ((1,'careful'), (2,'quick')):
                for draft in drafts[offset::3]:
                    r.page(preview, 'attitudes', 'owner.replay', {'space':r.SPACE,
                        'identity':r.IDENTITY,'name':f'comparer-{profile}',
                        'item':pending[draft]['subject'],'value':[97]})
            current = r.page(preview, 'attitudes', 'api.current', {'space':r.SPACE,
                'kinds':[r.KINDS[6]],'subjects':None})
            assert len(current) == 105, len(current)
            params = {'ranking':ranking,'lens':lens}
            assert len(r.page(preview, 'ranking', 'api.order', params)) == 15
            assert len(r.page(preview, 'ranking', 'api.top', {**params,'k':5})) == 5
            assert r.page(preview, 'ranking', 'api.own', {**params,'author':'self'})
            pairs = r.page(preview, 'ranking', 'api.next-pairs', {**params,'taker':'agent:local/ranking/comparer-careful/careful','count':1})
            assert len(pairs) == 1 and pairs[0]['a'] != pairs[0]['b'] and {pairs[0]['a'], pairs[0]['b']} <= set(films), pairs
            assert len(r.page(preview, 'ranking', 'api.inspect', {**params,'target':ranking})) >= 105
            assert len(r.page(preview, 'ranking', 'api.inspect', {**params,'target':'self'})) >= 35
            assert len(r.page(preview, 'ranking', 'api.inspect', {**params,
                'target':'agent:local/ranking/comparer-careful/careful'})) >= 35
            print('ranking importer e2e: C3 add, C6 re-emit, 15 entries, 105 preferences, three authors passed')
        finally:
            if preview:
                r.command('watane-dev', 'serve', '--stop', '--dir', str(tmp / 'consumer'))


if __name__ == '__main__':
    main()
