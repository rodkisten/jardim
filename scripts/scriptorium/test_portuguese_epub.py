import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("portuguese_import", pathlib.Path(__file__).with_name("import-portuguese.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class PortugueseEpubTests(unittest.TestCase):
    def test_split_preserves_every_paragraph_and_order(self):
        units = []
        paragraphs = ["a" * 5000, "b" * 3000, "c" * 2000]
        module.split_chapter(paragraphs, "Livro I", units)
        self.assertEqual([u["ordinal"] for u in units], [0, 1])
        self.assertEqual(units[0]["reference"], "CAPÍTULO · Livro I")
        self.assertEqual(units[1]["reference"], "Livro I · 2")
        self.assertEqual("\n\n".join(u["body"] for u in units), "\n\n".join(paragraphs))

    def test_rejects_unreviewed_source_even_if_zip(self):
        with self.assertRaisesRegex(ValueError, "digest"):
            module.parse_epub(b"PK", module.BOOKS[0])
