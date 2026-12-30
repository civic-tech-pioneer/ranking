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
    def test_regress_S488_added_wit_in_ranking_or_agent_copy_is_rejected(self):
        for dependency in ('ranking', 'agent'):
            with self.subTest(dependency=dependency), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                shutil.copytree(check_copies.ROOT / 'tests/fixtures', root / 'tests/fixtures')
                shutil.copytree(check_copies.ROOT / 'wit', root / 'wit')
                (root / f'tests/fixtures/consumer/wit/deps/{dependency}/extra.wit').write_text(
                    'package mods:ranking@0.1.0;\ninterface extra { bonus: func() -> u32; }\n')
                with patch.object(check_copies, 'ROOT', root):
                    with self.assertRaises(SystemExit) as caught:
                        check_copies.main()
                self.assertEqual(str(caught.exception),
                    f"Cr-async importer dependency WIT copy set differs: added ['{dependency}/extra.wit']; missing []")

    def test_s488_ac1_added_wit_is_rejected(self):
        for dependency in ('watane-host', 'attitudes', 'other'):
            for nested in ('', 'nested/'):
                with self.subTest(dependency=dependency, nested=nested), tempfile.TemporaryDirectory() as directory:
                    root = Path(directory)
                    source = check_copies.ROOT / 'tests/fixtures/consumer/wit/deps'
                    fixture = root / 'tests/fixtures/consumer/wit/deps'
                    shutil.copytree(source, fixture)
                    extra = fixture / dependency / nested / 'extra.wit'
                    extra.parent.mkdir(parents=True, exist_ok=True)
                    extra.write_text('package extra:test;')
                    with patch.object(check_copies, 'ROOT', root):
                        with self.assertRaisesRegex(SystemExit, 'copy set differs') as caught:
                            check_copies.check_importer_dependencies()
                    self.assertIn(f'{dependency}/{nested}extra.wit', str(caught.exception))

    def test_s488_clean_importer_copy_passes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = check_copies.ROOT / 'tests/fixtures/consumer/wit/deps'
            shutil.copytree(source, root / 'tests/fixtures/consumer/wit/deps')
            with patch.object(check_copies, 'ROOT', root):
                check_copies.check_importer_dependencies()

    def test_s488_ac2_missing_wit_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = check_copies.ROOT / 'tests/fixtures/consumer/wit/deps'
            fixture = root / 'tests/fixtures/consumer/wit/deps'
            shutil.copytree(source, fixture)
            (fixture / 'attitudes/attitudes.wit').unlink()
            with patch.object(check_copies, 'ROOT', root):
                with self.assertRaisesRegex(SystemExit, 'copy set differs') as caught:
                    check_copies.check_importer_dependencies()
            self.assertIn('attitudes/attitudes.wit', str(caught.exception))

    def test_s534_ac4_all_vendored_wit_copies_are_pinned(self):
        roots = ('wit/deps', 'tests/fixtures/governor/wit/deps')
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for source_root in roots:
                shutil.copytree(check_copies.ROOT / source_root, root / source_root)
            with patch.object(check_copies, 'ROOT', root):
                check_copies.check_attitudes_wit_copies()
                for source_root in roots:
                    for name in check_copies.EXPECTED_CURRENT_DEPS:
                        if name == 'ranking/world.wit':
                            continue
                        with self.subTest(root=source_root, name=name):
                            copy = root / source_root / name
                            original = copy.read_bytes()
                            try:
                                copy.write_bytes(original + b'\n// drift\n')
                                with self.assertRaisesRegex(SystemExit, 'WIT copy differs'):
                                    check_copies.check_attitudes_wit_copies()
                            finally:
                                copy.write_bytes(original)

    def test_s599_ac2_governor_copy_tracks_current_c3(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = check_copies.ROOT
            governor = root / 'tests/fixtures/governor/wit/deps/ranking/world.wit'
            governor.parent.mkdir(parents=True)
            shutil.copyfile(source / 'tests/fixtures/governor/wit/deps/ranking/world.wit', governor)
            world = root / 'wit/world.wit'
            world.parent.mkdir(parents=True)
            shutil.copyfile(source / 'wit/world.wit', world)
            with patch.object(check_copies, 'ROOT', root):
                check_copies.check_governor_wit_copy()
                governor.write_bytes(governor.read_bytes() + b'// drift\n')
                with self.assertRaisesRegex(SystemExit, 'governor WIT copy differs'):
                    check_copies.check_governor_wit_copy()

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
