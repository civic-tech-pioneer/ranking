"""Optimized Python must still check pinned providers (TECHNICAL section 7)."""
import subprocess
import sys
import unittest
from pathlib import Path


class PinnedCheckout(unittest.TestCase):
    def test_ac1_wrong_checkout_fails_under_optimized_python(self):
        root = Path(__file__).resolve().parents[1]
        script = """import tempfile
from pathlib import Path
from unittest.mock import patch
import role_e2e
with tempfile.TemporaryDirectory() as directory:
    with patch.object(role_e2e, 'command', side_effect=['', '', '', '', 'wrong-commit']):
        role_e2e.clone_at('source', 'expected-commit', Path(directory) / 'checkout')
"""
        run = subprocess.run([sys.executable, '-O', '-c', script], cwd=root / 'tests', capture_output=True, text=True)
        self.assertNotEqual(run.returncode, 0, run.stdout)
        self.assertIn('pinned checkout', run.stderr)


if __name__ == '__main__':
    unittest.main()
