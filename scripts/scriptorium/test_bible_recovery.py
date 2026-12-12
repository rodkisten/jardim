import unittest
from bible_sequence import Sequence

class SequenceRecoveryTests(unittest.TestCase):
    def test_forward_anchor(self):
        state = Sequence(book="Gênesis", chapter=1, verse=2)
        self.assertEqual(state.accept({"kind":"verse","number":5,"recovery_anchor":True}), "ambiguous")
        self.assertEqual(state.accept({"kind":"verse","number":6}), "candidate")

    def test_unconfirmed_gap(self):
        state = Sequence(book="Gênesis", chapter=1, verse=2)
        self.assertEqual(state.accept({"kind":"verse","number":5}), "ambiguous")
        self.assertEqual(state.verse, 2)

    def test_backward_anchor(self):
        state = Sequence(book="Gênesis", chapter=1, verse=8)
        self.assertEqual(state.accept({"kind":"verse","number":5,"recovery_anchor":True}), "ambiguous")
        self.assertEqual(state.verse, 8)

    def test_rejection_reason_and_reset(self):
        state = Sequence(book="Gênesis", chapter=1, verse=2)
        self.assertEqual(state.accept({"kind": "verse", "number": 5}), "ambiguous")
        self.assertEqual(state.reason, "verse_gap")
        self.assertEqual(state.accept({"kind": "verse", "number": 3}), "candidate")
        self.assertEqual(state.reason, "")

    def test_backward_reason(self):
        state = Sequence(book="Gênesis", chapter=1, verse=8)
        self.assertEqual(state.accept({"kind": "verse", "number": 5}), "ambiguous")
        self.assertEqual(state.reason, "backward_verse")
