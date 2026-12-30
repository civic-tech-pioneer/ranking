"""S650 literal-guard regressions for split names and code after a test module."""
from pathlib import Path
import runpy
import tempfile
import unittest


guard = runpy.run_path(str(Path(__file__).with_name('check-identity-literals.py')))


class IdentityLiteralGuardTest(unittest.TestCase):
    def test_split_names_and_code_after_tests_are_scanned(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'logic/src').mkdir(parents=True)
            (root / 'ui-src/src').mkdir(parents=True)
            (root / 'ui-src/public').mkdir(parents=True)
            (root / 'logic/src/lib.rs').write_text(
                '#[cfg(test)]\nmod tests {\n    const OLD: &str = "local/ranking";\n}\n'
                'const BAD: &str = concat!("local/", "ranking");\n')
            (root / 'logic/src/fit.rs').write_text('const BAD: &str = "local/";\n')
            (root / 'ui-src/src/App.tsx').write_text("const bad = 'local/' + 'ranking';\n")
            (root / 'ui-src/index.html').write_text('<p>local/</p>\n')
            (root / 'ui-src/public/demo-cassette.json').write_text(
                '"identity": "local/ranking",\n'
                '"subject": {"kind": "local/ranking#subject.pair", "title": "Example ranking pair"},\n')
            self.assertEqual(set(guard['violations'](root)), {
                ('logic/src/lib.rs', 5), ('logic/src/fit.rs', 1),
                ('ui-src/src/App.tsx', 1), ('ui-src/index.html', 1),
            })


if __name__ == '__main__':
    unittest.main()
