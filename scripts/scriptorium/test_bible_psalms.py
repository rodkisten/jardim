import unittest
from bible_sequence import Sequence
from bible_layout_audit import markers

class PsalmTests(unittest.TestCase):
    def test_dual(self):
        events = markers.candidates("SALMO 14 (13)\n1Texto")
        chapter = next(e for e in events if e["kind"] == "chapter")
        self.assertEqual((chapter["number"], chapter["alternate_number"]), (14, 13))

    def test_context(self):
        state = Sequence()
        state.accept({"kind":"book","book":"Jó"})
        self.assertEqual(state.accept({"kind":"chapter","number":1,"psalm_heading":True}), "candidate")
        self.assertEqual(state.book, "Salmos")
        self.assertEqual(state.accept({"kind":"verse","number":1}), "candidate")

    def test_invalid(self):
        self.assertFalse(any(e.get("psalm_heading") for e in markers.candidates("SALMO 151")))

    def test_split_heading(self):
        events = markers.candidates("SALMO\n114\n(113)\n1Texto")
        chapter = next(e for e in events if e.get("psalm_heading"))
        self.assertEqual((chapter["number"], chapter["alternate_number"]), (114, 113))

    def test_title_separator(self):
        events = markers.candidates("SALMO 15 (14) — Título\n1Texto")
        self.assertEqual(next(e for e in events if e.get("psalm_heading"))["number"], 15)

    def test_prose_is_not_heading(self):
        self.assertFalse(any(e.get("psalm_heading") for e in markers.candidates("Salmo 15 foi citado.")))
