"""Pin drift checks for S484, owned by TECHNICAL section 6."""
import tempfile
import unittest
import importlib.util
import shutil
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('check_copies', Path(__file__).with_name('check-copies.py'))
assert spec and spec.loader
check_copies = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_copies)


class ImporterCopies(unittest.TestCase):
    def test_s488_ac1_added_wit_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = check_copies.ROOT / 'tests/fixtures/consumer/wit/deps'
            fixture = root / 'tests/fixtures/consumer/wit/deps'
            shutil.copytree(source, fixture)
            for dependency in ('watane-host', 'attitudes'):
                with self.subTest(dependency=dependency):
                    extra = fixture / dependency / 'extra.wit'
                    extra.write_text('package extra:test;')
                    with patch.object(check_copies, 'ROOT', root):
                        with self.assertRaisesRegex(SystemExit, 'importer.*WIT copy'):
                            check_copies.check_importer_dependencies()
                    extra.unlink()

    def test_s488_ac2_missing_wit_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = check_copies.ROOT / 'tests/fixtures/consumer/wit/deps'
            fixture = root / 'tests/fixtures/consumer/wit/deps'
            shutil.copytree(source, fixture)
            (fixture / 'attitudes/attitudes.wit').unlink()
            with patch.object(check_copies, 'ROOT', root):
                with self.assertRaisesRegex(SystemExit, 'importer.*WIT copy'):
                    check_copies.check_importer_dependencies()

    def test_s488_ac3_main_runs_importer_check(self):
        with patch.object(check_copies, 'check_importer_dependencies', side_effect=RuntimeError('importer check called')):
            with self.assertRaisesRegex(RuntimeError, 'importer check called'):
                check_copies.main()

    def test_ac3_host_and_attitudes_wit_are_pinned(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = check_copies.ROOT / 'tests/fixtures/consumer/wit/deps'
            fixture = root / 'tests/fixtures/consumer/wit/deps'
            shutil.copytree(source, fixture)
            for name in ('watane-host/host.wit', 'attitudes/world.wit', 'attitudes/attitudes.wit'):
                with self.subTest(name=name):
                    path = fixture / name
                    original = path.read_bytes()
                    path.write_bytes(original + b'\n// drift\n')
                    with patch.object(check_copies, 'ROOT', root):
                        with self.assertRaisesRegex(SystemExit, 'importer.*WIT copy'):
                            check_copies.check_importer_dependencies()
                    path.write_bytes(original)


if __name__ == '__main__':
    unittest.main()
