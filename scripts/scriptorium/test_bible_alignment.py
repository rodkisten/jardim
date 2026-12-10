import unittest
from bible_alignment import align

def marker(number, offset=0, part=""):
    return dict(kind="verse", number=number, part=part, offset=offset)

class AlignmentTests(unittest.TestCase):
    def test_unique(self):
        matches, unresolved = align([marker(1), marker(2)], [marker(1, 5), marker(9, 8), marker(2, 12)])
        self.assertEqual([m["offset"] for m in matches], [5, 12])
        self.assertEqual(unresolved, 0)

    def test_duplicate(self):
        matches, unresolved = align([marker(1), marker(2)], [marker(1, 5), marker(1, 8), marker(2, 12)])
        self.assertEqual([m["offset"] for m in matches], [12])
        self.assertEqual(unresolved, 1)

    def test_missing(self):
        self.assertEqual(align([marker(1), marker(2)], [marker(1)]), ([], 2))

    def test_parts(self):
        matches, unresolved = align([marker(4, part="b")], [marker(4, 5, "a"), marker(4, 9, "b")])
        self.assertEqual(matches[0]["offset"], 9)
        self.assertEqual(unresolved, 0)


class RecoveryTests(unittest.TestCase):
    def test_missing_middle(self):
        from bible_alignment import recover
        matches, missing = recover([marker(1), marker(2), marker(3)], [marker(1, 5), marker(3, 20)])
        self.assertEqual([m["offset"] for m in matches], [5, 20])
        self.assertEqual(missing, 1)

    def test_ambiguous_source(self):
        from bible_alignment import recover
        matches, missing = recover([marker(1), marker(2)], [marker(1, 5), marker(1, 8), marker(2, 20)])
        self.assertEqual([m["offset"] for m in matches], [20])
        self.assertEqual(missing, 1)

    def test_ambiguous_evidence(self):
        from bible_alignment import recover
        self.assertEqual(recover([marker(1), marker(1)], [marker(1, 5)]), ([], 2))

    def test_crossing(self):
        from bible_alignment import recover
        self.assertEqual(recover([marker(1), marker(2)], [marker(2, 5), marker(1, 8)]), ([], 2))

    def test_empty(self):
        from bible_alignment import recover
        self.assertEqual(recover([marker(1)], []), ([], 1))
        self.assertEqual(recover([], [marker(1)]), ([], 0))
