import unittest
from bible_sequence import Sequence, SINGLE_CHAPTER

class SingleChapterTests(unittest.TestCase):
    def test_implicit_chapter(self):
        for book in SINGLE_CHAPTER:
            state = Sequence()
            self.assertEqual(state.accept({"kind":"book","book":book}), "candidate")
            self.assertEqual(state.chapter, 1)
            self.assertEqual(state.accept({"kind":"verse","number":1}), "candidate")

    def test_explicit_chapter(self):
        state = Sequence()
        state.accept({"kind":"book","book":"Judas"})
        self.assertEqual(state.accept({"kind":"chapter","number":1}), "candidate")
        self.assertEqual(state.accept({"kind":"verse","number":1}), "candidate")

    def test_regular_book(self):
        state = Sequence()
        state.accept({"kind":"book","book":"Gênesis"})
        self.assertEqual(state.chapter, 0)
        self.assertEqual(state.accept({"kind":"verse","number":1}), "ambiguous")
