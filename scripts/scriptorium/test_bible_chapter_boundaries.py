"""Evidence-based chapter recovery for the Jerusalem edition."""
import unittest

from bible_alignment import recover
from bible_canonical_audit import canonical_audit
from bible_layout_audit import markers
from bible_sequence import Sequence


def source(ordinal, body):
    return {"ordinal": ordinal, "id": ordinal, "body": body}


def layout(ordinal, *numbers):
    return {"page": ordinal, "runs": [
        {"text": str(number), "font": "TimesNewRomanPS", "size": 8.04,
         "flags": 1, "superscript": True, "bbox": [0, 0, 1, 1]}
        for number in numbers
    ]}


def refs_for(body, numbers):
    refs, _ = canonical_audit([layout(1, *numbers)], [source(1, body)])
    return [(ref["book"], ref["chapter"], ref["verse"], ref["status"]) for ref in refs]


def candidate(number, offset=0, **extra):
    return dict(kind="verse", number=number, offset=offset, part="", **extra)


class FusedChapterTests(unittest.TestCase):
    def test_fused_token_has_one_source_slot(self):
        raw = markers.candidates("141Texto. 2Outro.")
        verses = [m for m in raw if m["kind"] == "verse"]
        self.assertEqual(len(verses), 2)
        self.assertEqual(verses[0]["fused_chapter_candidate"], 14)
        matches, unresolved = recover([candidate(1), candidate(2)], raw)
        self.assertEqual(unresolved, 0)
        self.assertEqual(matches[0]["source_offset"], 0)
        self.assertEqual(matches[0]["offset"], 2)
        self.assertEqual(matches[0]["fused_chapter"], 14)

    def test_real_verse_21_is_not_split(self):
        raw = markers.candidates("21Texto. 22Outro.")
        matches, unresolved = recover([candidate(21), candidate(22)], raw)
        self.assertEqual(unresolved, 0)
        self.assertEqual(matches[0]["offset"], 0)
        self.assertNotIn("fused_chapter", matches[0])
        state = Sequence(book="Jó", chapter=1, verse=20)
        self.assertEqual(state.accept(raw[0]), "candidate")
        self.assertEqual(state.verse, 21)

    def test_alternatives_cannot_both_consume_token(self):
        raw = [candidate(21, fused_chapter_candidate=2)]
        self.assertEqual(recover([candidate(21), candidate(1)], raw), ([], 2))

    def test_fused_chapter_requires_following_verse_two(self):
        body = "JÓ\n1 1Texto. 2Outro.\n21Fim."
        result = refs_for(body, [1, 2, 1])
        self.assertFalse(any(chapter == 2 for _, chapter, _, _ in result))

    def test_fused_chapter_recovers_sequence_and_offsets(self):
        body = "JÓ\n1 1Texto. 2Outro.\n21Novo capítulo. 2Continua."
        refs, _ = canonical_audit([layout(1, 1, 2, 1, 2)], [source(1, body)])
        self.assertEqual([(r["chapter"], r["verse"], r["status"]) for r in refs],
                         [(1, 1, "candidate"), (1, 2, "candidate"),
                          (2, 1, "candidate"), (2, 2, "candidate")])
        self.assertEqual(refs[2]["spans"][0]["start_offset"], body.index("21Novo") + 1)

    def test_disallowed_fused_chapter_does_not_claim_verse(self):
        state = Sequence(book="Jó", chapter=3, verse=0)
        self.assertEqual(state.accept({"kind": "verse", "number": 1, "fused_chapter": 2}),
                         "ambiguous")
        self.assertEqual(state.verse, 0)


class PsalmNumberingTests(unittest.TestCase):
    def test_extended_alternative_headings(self):
        body = "SALMO 114 (113 A)\nSALMO 115 (113 B)\nSALMO 116 (114-\n\n115)\nSALMO 147 (146-147)"
        events = markers.candidates(body)
        self.assertEqual([(m["number"], m["alternate_number"], m.get("alternate_end"),
                           m.get("alternate_suffix")) for m in events],
                         [(114, 113, None, "A"), (115, 113, None, "B"),
                          (116, 114, 115, None), (147, 146, 147, None)])

    def test_combined_psalm_is_quarantined_until_next_heading(self):
        body = "SALMOS\nSALMO 1\n1Texto. 2Outro.\nSALMO 2-3\n1Combinado. 2Continua.\nSALMO 4\n1Novo. 2Fim."
        result = refs_for(body, [1, 2, 1, 2, 1, 2])
        self.assertFalse(any(chapter in (2, 3) for _, chapter, _, _ in result))
        self.assertIn(("Salmos", 4, 1, "candidate"), result)
        self.assertIn(("Salmos", 4, 2, "candidate"), result)

    def test_explicit_psalm_heading_recovers_forward_gap(self):
        state = Sequence(book="Salmos", chapter=8, verse=10)
        chapter = markers.candidates("SALMO 11 (10)")[0]
        self.assertEqual(state.accept(chapter), "ambiguous")
        self.assertEqual(state.chapter, 11)
        self.assertEqual(state.accept({"kind": "verse", "number": 1}), "candidate")


class ImplicitOpeningTests(unittest.TestCase):
    def test_luke_book_opening_without_chapter_number(self):
        body = "EVANGELHO SEGUNDO SÃO LUCAS\n\nPrólogo — 1Texto. 2Outro. 3Continuação."
        self.assertEqual(refs_for(body, [1, 2, 3]),
                         [("Lucas", 1, n, "candidate") for n in (1, 2, 3)])

    def test_opening_does_not_override_explicit_chapter(self):
        body = "GÊNESIS\n1 1Texto. 2Outro."
        self.assertEqual(refs_for(body, [1, 2]),
                         [("Gênesis", 1, n, "candidate") for n in (1, 2)])

    def test_explicit_layout_recovery_prevents_implicit_chapter(self):
        body = "JÓ\n3\n1Texto. 2Continua."
        page = layout(1, 1, 2)
        page["runs"].insert(0, {"text": "3", "font": "TimesNewRomanPS-BoldMT",
                               "flags": 16, "size": 14, "superscript": False})
        refs, _ = canonical_audit([page], [source(1, body)])
        self.assertEqual([(r["chapter"], r["verse"]) for r in refs], [(3, 1), (3, 2)])

    def test_opening_with_preceding_unaligned_marker_is_not_inferred(self):
        body = "EVANGELHO SEGUNDO SÃO LUCAS\n9Outro. 1Texto. 2Continua."
        self.assertEqual(refs_for(body, [1, 2]), [])


if __name__ == "__main__":
    unittest.main()
