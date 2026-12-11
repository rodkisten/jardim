import unittest
from bible_sequence import Sequence

class BibleLimitsTest(unittest.TestCase):
    def test_invalid_verse_does_not_advance_state(self):
        state = Sequence(book="Isaías", chapter=57, verse=21)
        self.assertEqual(state.accept({"kind":"verse","number":22,"recovery_anchor":True}), "ambiguous")
        self.assertEqual(state.verse, 21)
        self.assertEqual(state.accept({"kind":"chapter","number":58}), "candidate")
        self.assertEqual(state.accept({"kind":"verse","number":1}), "candidate")
