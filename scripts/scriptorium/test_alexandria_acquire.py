"""Tests for the Alexandria acquisition boundary."""
import pathlib
import runpy
import unittest

source_host = runpy.run_path(str(pathlib.Path(__file__).with_name("alexandria-acquire.py")))["source_host"]


class SourceTests(unittest.TestCase):
    def test_allowed(self):
        self.assertEqual(source_host("https://www.vatican.va/document.pdf"), "vatican.va")

    def test_rejected(self):
        for url in ("http://vatican.va/a", "https://vatican.va.evil.test/a",
                    "https://user@vatican.va/a", "https://vatican.va:443/a",
                    "https://127.0.0.1/a"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                source_host(url)


if __name__ == "__main__":
    unittest.main()
