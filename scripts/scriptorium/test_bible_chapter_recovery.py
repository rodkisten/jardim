import unittest
from bible_sequence import Sequence

class ChapterRecoveryTests(unittest.TestCase):
    def test_forward(self):
        state = Sequence(book="Gênesis", chapter=2, verse=10)
        self.assertEqual(state.accept(dict(kind="chapter", number=4, chapter_anchor=True)), "ambiguous")
        self.assertEqual(state.chapter, 4)
        self.assertEqual(state.accept(dict(kind="verse", number=1)), "candidate")

    def test_no_anchor(self):
        state = Sequence(book="Gênesis", chapter=2)
        state.accept(dict(kind="chapter", number=4))
        self.assertEqual(state.chapter, 2)

    def test_backward(self):
        state = Sequence(book="Gênesis", chapter=4)
        state.accept(dict(kind="chapter", number=2, chapter_anchor=True))
        self.assertEqual(state.chapter, 4)

    def test_single_chapter(self):
        state = Sequence(book="Judas", chapter=1)
        state.accept(dict(kind="chapter", number=3, chapter_anchor=True))
        self.assertEqual(state.chapter, 1)
