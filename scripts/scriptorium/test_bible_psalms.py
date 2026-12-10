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
