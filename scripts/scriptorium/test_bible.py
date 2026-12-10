"""Regression tests for scripture marker and sequence handling."""
import importlib.util
from pathlib import Path
import unittest
from bible_sequence import Sequence, validate_pages

spec = importlib.util.spec_from_file_location("markers", Path(__file__).with_name("bible-markers.py"))
markers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(markers)

class BibleTests(unittest.TestCase):
    def test_canon(self):
        self.assertEqual(len(markers.BOOKS), 73)
        self.assertEqual(len(set(markers.BOOKS)), 73)

    def test_markers(self):
        result = markers.candidates("GÊNESIS\n\n1 1Texto.2Outro. 3Mais. 4aParte. 4bFim.")
        self.assertEqual([(m["number"], m.get("part", "")) for m in result if m["kind"] == "verse"],
                         [(1,""), (2,""), (3,""), (4,"a"), (4,"b")])
        self.assertEqual(result[0]["book"], "Gênesis")

    def test_utf16(self):
        self.assertEqual(markers.utf16_offset("🌻abc", 1), 2)

    def test_continuation_and_duplicates(self):
        pages = [(2, markers.candidates("GÊNESIS\n1 1Texto.2Outro.")),
                 (3, markers.candidates("3Mais. 2Repetido. 4aParte. 4bFim."))]
        result = list(validate_pages(pages))
        verses = [m for m in result if m["kind"] == "verse"]
        self.assertEqual([m["status"] for m in verses],
                         ["candidate","candidate","candidate","ambiguous","candidate","candidate"])

    def test_gap_does_not_advance(self):
        state = Sequence("Gênesis", 1, 2)
        self.assertEqual(state.accept({"kind":"verse","number":4}), "ambiguous")
        self.assertEqual(state.verse, 2)

    def test_page_order(self):
        with self.assertRaises(ValueError):
            list(validate_pages([(2, []), (2, [])]))

if __name__ == "__main__":
    unittest.main()
