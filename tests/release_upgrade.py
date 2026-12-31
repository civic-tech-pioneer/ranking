"""Published 0.2.0 consumer and home upgrade (TECHNICAL sections 1, 6, 9; F-API-1).

Build the pinned runner with ``cargo build --manifest-path ../.s648-runner/runner/Cargo.toml``.
Build the agent mock, pinned Attitudes, and this Ranking with ``watane-dev test`` first.
Use watane-dev 0.2.0 and Playwright's Chromium, then run::

    python3 tests/release_upgrade.py --runner-src ../.s648-runner \
        --agent ../agentic-harness/mock --attitudes ../.s648-runner
"""

import argparse
import json
import shutil
from pathlib import Path
import subprocess
import tarfile
import tempfile

from s650_published_e2e import ROOT, LENS, SUFFIXES, call, ok, start, stop

RANKING_OLD = 'e07e261d3d8f102d8ba77a041c89462bc9260fd0'
ATTITUDES_OLD = '16a2c0de5734a6125f17f0d3cbc0ae8819293ba7'
WRITER = ROOT / 'tests/fixtures/release-upgrade-writer'
REPOS = {'ranking': 'https://github.com/civic-tech-pioneer/ranking.git',
         'attitudes': 'https://github.com/civic-tech-pioneer/attitudes.git'}


def command(*args, cwd=None):
    result = subprocess.run(args, cwd=cwd, text=True, capture_output=True,
                            timeout=300, check=True)
    return result.stdout.strip()


def published_source(folder, name, revision, local_sources):
    source = folder / name
    source.mkdir()
    for repo in local_sources:
        if repo is None or not (repo / '.git').exists():
            continue
        found = subprocess.run(['git', 'cat-file', '-e', f'{revision}^{{commit}}'],
                               cwd=repo, capture_output=True)
        if found.returncode:
            continue
        archive = folder / f'{name}.tar'
        command('git', 'archive', '--format=tar', '-o', str(archive), revision, cwd=repo)
        with tarfile.open(archive) as contents:
            contents.extractall(source, filter='data')
        archive.unlink()
        return source
    command('git', 'init', '-q', cwd=source)
    command('git', 'fetch', '--depth', '1', '--no-tags', REPOS[name], revision, cwd=source)
    command('git', 'checkout', '-q', '--detach', 'FETCH_HEAD', cwd=source)
    assert command('git', 'rev-parse', 'HEAD', cwd=source) == revision
    return source


def provider(folder, providers):
    (folder / '.watane-dev.json').write_text(json.dumps({'local_providers': providers}))


def build_published(folder, agent, current_attitudes):
    old_attitudes = published_source(folder, 'attitudes', ATTITUDES_OLD,
                                     (ROOT.parent / 'attitudes', current_attitudes))
    old_ranking = published_source(folder, 'ranking', RANKING_OLD, (ROOT,))
    old_consumer = old_ranking / 'tests/fixtures/consumer'
    writer = folder / 'writer'
    shutil.copytree(WRITER, writer, ignore=shutil.ignore_patterns('.watane-dev.json', 'logic.wasm', 'target'))
    # Keep the writer's old C1 dependency closure byte-for-byte from the published source.
    old_deps = old_attitudes / 'tests/fixtures/consumer/wit/deps'
    for copy in (writer / 'wit/deps').rglob('*.wit'):
        assert copy.read_bytes() == (old_deps / copy.relative_to(writer / 'wit/deps')).read_bytes()
    provider(writer, {'attitudes': str(old_attitudes)})
    provider(old_attitudes, {'agent': str(agent)})
    provider(old_ranking, {'attitudes': str(old_attitudes)})
    provider(old_consumer, {'ranking': str(old_ranking), 'attitudes': str(old_attitudes)})
    for mod in (old_attitudes, old_ranking, old_consumer, writer):
        command('watane-dev', 'test', '--dir', str(mod))
        assert (mod / 'logic.wasm').is_file(), mod
    return old_attitudes, old_ranking, old_consumer, writer


def snapshot(ready, ranking, attitudes, space, board):
    statements = ok(ready, attitudes, 'api.current',
                    {'space': space, 'kinds': [f'{ranking["identity"]}#{kind}'
                                               for kind in SUFFIXES if kind.startswith('ranking.')],
                     'subjects': None})
    drafts = ok(ready, attitudes, 'api.drafts', {'space': space})
    entries = ok(ready, ranking, 'api.entries', {'ranking': board})
    pending = {board, *(row['subject'] for row in entries),
               *(row['subject'] for row in statements + drafts)}
    objects = {}
    while pending:
        subject = pending.pop()
        if subject in objects:
            continue
        obj = ok(ready, attitudes, 'api.get', {'id': subject})
        objects[subject] = obj
        pending.update(ref for ref in obj['refs'] if ref not in objects)
    return {
        'objects': objects,
        'list': ok(ready, ranking, 'api.list', {'space': space}),
        'entries': entries,
        'statements': statements,
        'drafts': drafts,
        'approval': ok(ready, attitudes, 'owner.access', {'space': space}),
        'roles': ok(ready, attitudes, 'api.roles', {'space': space}),
        'order': ok(ready, ranking, 'api.order', {'ranking': board, 'lens': LENS}),
    }


def check_local_upgrade(binary, agent, current_attitudes, old, home, screenshot):
    old_attitudes, old_ranking, old_consumer, _ = old
    mode = 'local'
    space = 'published-upgrade-local'
    first, ready = start(binary, mode, [agent, old_attitudes, old_ranking, old_consumer], home=home)
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        ranking, attitudes, consumer = (mods[name] for name in
                                        ('ranking', 'attitudes', 'ranking-consumer'))
        assert ranking['change'] == attitudes['change'] == 'new', mods
        assert call(ready, consumer, 'probe.ping', {}) is True
        assert call(ready, consumer, 'probe.self-read-refused', {}) is True  # F-API-1: old C3 calls
        owner = ranking['identity']
        assert owner == 'local/ranking'
        kinds = [f'{owner}#{name}' for name in SUFFIXES]
        listing = call(ready, ranking, 'api.list', {'space': space})
        assert listing == {'ok': []}, f'e07e261 cannot write a {mode} home: {listing}'
        ok(ready, attitudes, 'owner.approve',
           {'space': space, 'identity': owner, 'reads': kinds, 'writes': kinds})
        frame = {'title': 'Saved priorities', 'criterion': 'Most useful', 'open': True,
                 'top-k': 2, 'comparer-profiles': ['careful'], 'judge-profiles': [],
                 'judge-voices': [], 'muted-voices': [], 'archived': False}
        board = ok(ready, ranking, 'api.open-ranking', {'space': space, 'frame': frame})
        a = ok(ready, ranking, 'api.create-entry',
               {'ranking': board, 'title': 'A', 'body': '', 'link': ''})
        b = ok(ready, ranking, 'api.create-entry',
               {'ranking': board, 'title': 'B', 'body': '', 'link': ''})
        relation = ok(ready, ranking, 'api.prefer',
                      {'ranking': board, 'a': a, 'b': b, 'choice': 'a',
                       'basis': 'opinion', 'mode': 'draft'})
        ok(ready, attitudes, 'owner.confirm',
           {'space': space, 'decisions': [{'id': relation, 'action': 'confirm',
                                           'value': None}]})
        pending = ok(ready, ranking, 'api.pin',
                     {'ranking': board, 'subject': a, 'pinned': True, 'mode': 'draft'})
        ok(ready, attitudes, 'owner.enable-role',
           {'space': space, 'identity': owner, 'name': 'comparer-careful', 'enabled': True})
        before = snapshot(ready, ranking, attitudes, space, board)
        assert before['entries'] and before['statements'] and before['drafts'], before
        assert any(row['id'] == pending for row in before['drafts']), before['drafts']
        assert any(row['name'] == 'comparer-careful' and row['enabled'] for row in before['roles'])
        assert before['order'][0]['subject'] == a
    finally:
        stop(first)

    second, ready = start(binary, mode, [agent, current_attitudes, ROOT, old_consumer], home=home)
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        ranking2, attitudes2, consumer2 = (mods[name] for name in
                                           ('ranking', 'attitudes', 'ranking-consumer'))
        assert ranking2['identity'] == ranking['identity'] and ranking2['change'] == 'update', (ranking, ranking2)
        assert attitudes2['identity'] == attitudes['identity'] and attitudes2['change'] == 'update', (attitudes, attitudes2)
        assert consumer2['identity'] == consumer['identity'], (consumer, consumer2)
        assert call(ready, consumer2, 'probe.ping', {}) is True
        assert call(ready, consumer2, 'probe.self-read-refused', {}) is True
        assert snapshot(ready, ranking2, attitudes2, space, board) == before
        # F-AGT-7: an older approval did not grant the new direct self path.
        assert owner not in ok(ready, attitudes2, 'owner.self-state-access', {'space': space})
        assert call(ready, ranking2, 'api.prefer-as',
                    {'ranking': board, 'a': a, 'b': b, 'choice': 'b',
                     'basis': 'opinion', 'voice': 'self'}) == {'err': 'self_state_not_granted'}
        # Old grant still permits governing and reading, without direct self statements.
        extra = ok(ready, ranking2, 'api.create-entry',
                   {'ranking': board, 'title': 'Still addable', 'body': '', 'link': ''})
        assert extra.startswith(f'{owner}#subject.item:')
        check_older_approval_page(ready, ranking2, attitudes2, space, board, a, owner, screenshot)
        # A draft written before the update still confirms after the direct page grant.
        assert ok(ready, attitudes2, 'owner.confirm',
                  {'space': space, 'decisions': [{'id': pending, 'action': 'confirm',
                                                  'value': None}]}) is None
        history = ok(ready, attitudes2, 'api.history',
                     {'space': space, 'kinds': [f'{owner}#ranking.pin'], 'subjects': None})
        assert any(row['attitude']['id'] == pending and row['status'] == 'confirmed'
                   for row in history), history
        # The unchanged 0.2.0 consumer makes successful draft and add calls after the upgrade.
        ok(ready, ranking2, 'api.choose-prior', {'ranking': board, 'prior': 'stated'})
        external = ok(ready, attitudes2, 'api.subject',
                      {'space': space, 'kind': f'{owner}#subject.item',
                       'title': 'Imported by old consumer', 'body': '', 'refs': []})
        assert call(ready, consumer2, 'probe.add-subject',
                    {'ranking': board, 'subject': external}) is True
        assert external in {row['subject'] for row in ok(ready, ranking2, 'api.entries',
                                                        {'ranking': board})}
        prior_draft = call(ready, consumer2, 'probe.state-prior',
                           {'ranking': board, 'subject': external, 'per-mille': 720,
                            'label': 'Earlier caller', 'source': 'ranking consumer'})
        assert any(row['id'] == prior_draft for row in ok(ready, attitudes2, 'api.drafts',
                                                         {'space': space})), prior_draft
        print('local: old consumer links, saved home reads identically; page grant changes pin from refused to saved', flush=True)
    finally:
        stop(second)


def check_older_approval_page(ready, ranking, attitudes, space, board, subject, owner, screenshot):
    """The existing page asks for new consent before a direct self statement."""
    from playwright.sync_api import sync_playwright

    pin_kind = f'{owner}#ranking.pin'
    before_pins = ok(ready, attitudes, 'api.current',
                     {'space': space, 'kinds': [pin_kind], 'subjects': None})
    before_drafts = ok(ready, attitudes, 'api.drafts', {'space': space})
    assert before_pins == []
    with sync_playwright() as playwright:
        system = Path('/usr/bin/chromium')
        browser = playwright.chromium.launch(
            executable_path=str(system) if system.is_file() else None,
            args=['--no-sandbox', '--host-resolver-rules=MAP *.localhost 127.0.0.1'])
        try:
            page = browser.new_page(viewport={'width': 1280, 'height': 900})
            page.goto(ranking['url'])
            page.get_by_label('Space').fill(space)
            page.get_by_role('button', name='Show rankings').click()
            page.get_by_role('button', name='Saved priorities').click()
            page.get_by_text('A', exact=True).first.wait_for()
            pin = page.locator(f'[data-ladder-subject="{subject}"] .pin-action')
            pin.click()
            alert = page.get_by_role('alert').last
            alert.get_by_text("Ranking can't state as you yet. Allow it on Attitudes, then choose again.").wait_for()
            approval = alert.get_by_role('link', name='Open Attitudes')
            assert 'attitudes.localhost' in approval.get_attribute('href')
            assert ok(ready, attitudes, 'api.current',
                      {'space': space, 'kinds': [pin_kind], 'subjects': None}) == before_pins
            assert ok(ready, attitudes, 'api.drafts', {'space': space}) == before_drafts
            if screenshot:
                screenshot.parent.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(screenshot), full_page=True)
            approval.click()
            page.get_by_role('heading', name='Attitudes', exact=True).wait_for()
            page.locator('#space').fill(space)
            page.get_by_role('button', name='Load space').click()
            row = page.locator('article').filter(has=page.get_by_role('heading', name=owner, exact=True))
            row.get_by_text('This mod can draft for you, but not state as you.').wait_for()
            row.get_by_role('button', name='Let it state as you').click()
            page.get_by_role('status').filter(has_text=f'Allowed {owner} to state as you in {space}.').wait_for()
            assert owner in ok(ready, attitudes, 'owner.self-state-access', {'space': space})
            page.goto(ranking['url'])
            page.get_by_label('Space').fill(space)
            page.get_by_role('button', name='Show rankings').click()
            page.get_by_role('button', name='Saved priorities').click()
            page.locator(f'[data-ladder-subject="{subject}"] .pin-action').click()
            page.get_by_role('status').filter(has_text='Counted.').first.wait_for()
            pins = ok(ready, attitudes, 'api.current',
                      {'space': space, 'kinds': [pin_kind], 'subjects': None})
            assert len(pins) == 1 and pins[0]['subject'] != board and pins[0]['voice'] == 'self', pins
            assert ok(ready, attitudes, 'api.drafts', {'space': space}) == before_drafts
        finally:
            browser.close()


def saved_publisher_home(ready, attitudes, writer, space, subject, score_kind):
    return {
        'subject': ok(ready, attitudes, 'api.get', {'id': subject}),
        'statements': ok(ready, attitudes, 'api.current',
                         {'space': space, 'kinds': [score_kind], 'subjects': [subject]}),
        'drafts': ok(ready, attitudes, 'api.drafts', {'space': space}),
        'roles': ok(ready, attitudes, 'api.roles', {'space': space}),
        'approvals': ok(ready, attitudes, 'owner.access', {'space': space}),
        'writer': call(ready, writer, 'probe.identity', {}),
    }


def check_publisher_upgrade(binary, agent, current_attitudes, old, home):
    old_attitudes, old_ranking, old_consumer, writer = old
    space = 'published-upgrade-shared'
    first, ready = start(binary, 'shared',
                         [agent, old_attitudes, old_ranking, old_consumer, writer], home=home)
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        ranking, attitudes, consumer, old_writer = (mods[name] for name in
            ('ranking', 'attitudes', 'ranking-consumer', 'upgrade-writer'))
        assert ranking['change'] == attitudes['change'] == 'new'
        assert ranking['identity'].split('/')[0] == attitudes['identity'].split('/')[0]
        assert call(ready, consumer, 'probe.ping', {}) is True
        assert call(ready, consumer, 'probe.self-read-refused', {}) is True
        assert call(ready, ranking, 'api.list', {'space': space}) == {'err': 'kind_not_owned'}
        # The old ranking's failed declaration cannot be approved by C1.
        owner = ranking['identity']
        kinds = [f'{owner}#{name}' for name in SUFFIXES]
        old_approval = call(ready, attitudes, 'owner.approve',
                            {'space': space, 'identity': owner, 'reads': kinds, 'writes': kinds})
        assert old_approval == {'err': 'declaration_missing'}, old_approval
        writer_id = old_writer['identity']
        assert call(ready, old_writer, 'probe.identity', {}) == writer_id
        ok(ready, old_writer, 'probe.declare', {})
        item_kind, score_kind, worklist_kind = (
            f'{writer_id}#{name}' for name in ('subject.item', 'rating.score', 'rating.worklist'))
        ok(ready, attitudes, 'owner.approve', {'space': space, 'identity': writer_id,
                                               'reads': [item_kind, score_kind, worklist_kind],
                                               'writes': [item_kind, score_kind, worklist_kind]})
        ok(ready, attitudes, 'owner.enable-role',
           {'space': space, 'identity': writer_id, 'name': 'writer-check', 'enabled': True})
        written = ok(ready, old_writer, 'probe.write', {'space': space})
        subject, statement, draft = written.split('|')
        before = saved_publisher_home(ready, attitudes, old_writer, space, subject, score_kind)
        assert before['subject']['id'] == subject
        assert any(row['id'] == statement for row in before['statements'])
        assert any(row['id'] == draft for row in before['drafts']), before['drafts']
        assert before['drafts'] and any(row['enabled'] for row in before['roles'])
        assert any(row['identity'] == writer_id for row in before['approvals'])
        assert all(row['identity'] != owner for row in before['approvals'])
    finally:
        stop(first)

    second, ready = start(binary, 'shared',
                          [agent, current_attitudes, ROOT, old_consumer, writer], home=home)
    try:
        mods = {mod['local']: mod for mod in ready['mods']}
        ranking2, attitudes2, consumer2, writer2 = (mods[name] for name in
            ('ranking', 'attitudes', 'ranking-consumer', 'upgrade-writer'))
        assert ranking2['identity'] == ranking['identity'] and ranking2['change'] == 'update'
        assert attitudes2['identity'] == attitudes['identity'] and attitudes2['change'] == 'update'
        assert writer2['identity'] == writer_id
        assert call(ready, consumer2, 'probe.ping', {}) is True
        assert call(ready, consumer2, 'probe.self-read-refused', {}) is True
        assert saved_publisher_home(ready, attitudes2, writer2, space, subject, score_kind) == before
        assert ok(ready, ranking2, 'api.list', {'space': space}) == []
        assert owner not in ok(ready, attitudes2, 'owner.self-state-access', {'space': space})
        ok(ready, attitudes2, 'owner.approve',
           {'space': space, 'identity': owner, 'reads': kinds, 'writes': kinds})
        # A fresh ranking approval includes direct self consent; no second click.
        assert owner in ok(ready, attitudes2, 'owner.self-state-access', {'space': space})
        frame = {'title': 'First published ranking', 'criterion': 'More useful', 'open': True,
                 'top-k': 2, 'comparer-profiles': ['careful'], 'judge-profiles': [],
                 'judge-voices': [], 'muted-voices': [], 'archived': False}
        board = ok(ready, ranking2, 'api.open-ranking', {'space': space, 'frame': frame})
        a = ok(ready, ranking2, 'api.create-entry',
               {'ranking': board, 'title': 'A', 'body': '', 'link': ''})
        b = ok(ready, ranking2, 'api.create-entry',
               {'ranking': board, 'title': 'B', 'body': '', 'link': ''})
        relation = ok(ready, ranking2, 'api.prefer-as',
                      {'ranking': board, 'a': a, 'b': b, 'choice': 'a',
                       'basis': 'opinion', 'voice': 'self'})
        ok(ready, attitudes2, 'owner.enable-role',
           {'space': space, 'identity': owner, 'name': 'comparer-careful', 'enabled': True})
        order = ok(ready, ranking2, 'api.order', {'ranking': board, 'lens': LENS})
        assert order and order[0]['subject'] == a, order
        rows = ok(ready, attitudes2, 'api.current',
                  {'space': space, 'kinds': [f'{owner}#ranking.prefer'], 'subjects': None})
        assert any(row['id'] == relation and row['voice'] == 'self' for row in rows)
        roles = ok(ready, attitudes2, 'api.roles', {'space': space})
        assert any(row['name'] == 'comparer-careful' and row['enabled'] for row in roles)
        print('shared: old ranking refused exactly kind_not_owned; old data survived; fresh approval enabled a ranking', flush=True)
    finally:
        stop(second)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runner-src', type=Path, required=True)
    parser.add_argument('--agent', type=Path, required=True)
    parser.add_argument('--attitudes', type=Path, required=True)
    parser.add_argument('--mode', choices=['all', 'local', 'shared'], default='all')
    parser.add_argument('--screenshot', type=Path)
    args = parser.parse_args()
    runner = args.runner_src.resolve() / 'runner/target/debug/attitudes-release-runner'
    agent, attitudes = args.agent.resolve(), args.attitudes.resolve()
    for mod in (agent, attitudes, ROOT):
        assert (mod / 'logic.wasm').is_file(), mod
    with tempfile.TemporaryDirectory(dir=ROOT.parent, prefix='.release-upgrade-') as scratch:
        folder = Path(scratch)
        old = build_published(folder, agent, attitudes)
        if args.mode in ('all', 'local'):
            check_local_upgrade(runner, agent, attitudes, old, folder / 'local-home', args.screenshot)
        if args.mode in ('all', 'shared'):
            check_publisher_upgrade(runner, agent, attitudes, old, folder / 'shared-home')


if __name__ == '__main__':
    main()
