"""Reject fixed local/ranking names in production ranking code (TECHNICAL 6)."""
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
logic = (root / 'logic/src/lib.rs').read_text().split('\n#[cfg(test)]\nmod tests', 1)[0]
sources = [(root / 'logic/src/lib.rs', logic)]
sources.extend((path, path.read_text()) for path in (root / 'ui-src/src').rglob('*')
               if path.suffix in {'.ts', '.tsx'} and not path.name.endswith(('.test.ts', '.test.tsx')))
bad = [(str(path.relative_to(root)), n) for path, body in sources
       for n, line in enumerate(body.splitlines(), 1) if 'local/ranking' in line]
for path, line in bad:
    print(f'{path}:{line}: fixed installed identity')
sys.exit(bool(bad))
