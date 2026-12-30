"""Reject fixed local owners throughout shipped ranking code (TECHNICAL 6)."""
from pathlib import Path
import sys


ALLOWED = {
    'logic/src/lib.rs': {
        'static TEST_HOST_IDENTITY: RefCell<Result<&\'static str, ()>> = const { RefCell::new(Ok("local/ranking")) };',
        'const $name: &str = concat!("local/", "ranking#", $suffix);',
    },
    'ui-src/public/demo-cassette.json': {
        '"identity": "local/ranking",',
        '"subject": {"kind": "local/ranking#subject.pair", "title": "Example ranking pair"},',
    },
}


def shipped_rust_lines(body):
    """Skip top-level cfg(test) modules, including when production code follows one."""
    test_module = False
    test_attribute = False
    for number, line in enumerate(body.splitlines(), 1):
        stripped = line.strip()
        if test_module:
            if line == '}':
                test_module = False
            continue
        if test_attribute and stripped.startswith('mod ') and stripped.endswith('{'):
            test_module = True
            test_attribute = False
            continue
        if stripped == '#[cfg(test)]':
            test_attribute = True
        elif stripped and not stripped.startswith('//'):
            test_attribute = False
        yield number, line


def violations(root):
    files = sorted((root / 'logic/src').rglob('*.rs'))
    files += sorted(path for path in (root / 'ui-src/src').rglob('*') if path.is_file()
                    and '.test.' not in path.name and '.spec.' not in path.name)
    files += [root / 'ui-src/index.html', root / 'ui-src/public/demo-cassette.json']
    bad = []
    for path in files:
        if not path.is_file():
            continue
        relative = path.relative_to(root).as_posix()
        body = path.read_text(errors='replace')
        lines = (shipped_rust_lines(body) if path.suffix == '.rs'
                 else enumerate(body.splitlines(), 1))
        for number, line in lines:
            if 'local/' in line and line.strip() not in ALLOWED.get(relative, set()):
                bad.append((relative, number))
    return bad


def main():
    root = Path(__file__).resolve().parents[1]
    bad = violations(root)
    for path, number in bad:
        print(f'{path}:{number}: fixed installed identity')
    return bool(bad)


if __name__ == '__main__':
    sys.exit(main())
