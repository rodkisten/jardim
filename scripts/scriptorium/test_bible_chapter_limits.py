import unittest
from bible_sequence import Sequence

class ChapterLimitTests(unittest.TestCase):
    def test_impossible(self):
        state = Sequence(book="Gênesis", chapter=49)
        self.assertEqual(state.accept(dict(kind="chapter",number=51,chapter_anchor=True)), "ambiguous")
        self.assertEqual(state.chapter,49)

    def test_last(self):
        state = Sequence(book="Gênesis", chapter=49)
        self.assertEqual(state.accept(dict(kind="chapter",number=50)), "candidate")

    def test_psalms(self):
        state = Sequence(book="Salmos", chapter=150)
        self.assertEqual(state.accept(dict(kind="chapter",number=151,chapter_anchor=True)), "ambiguous")
