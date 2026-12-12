"""Regression tests for source gaps and safe index reconciliation."""
import unittest

from bible_canonical_audit import canonical_audit
from bible_layout_audit import audit, require_complete_source


def source(ordinal, body):
    return {"ordinal": ordinal, "id": ordinal, "body": body}


def layout(ordinal, *numbers, text=""):
    runs = [
        {"text": str(number), "font": "TimesNewRomanPS", "size": 8.04,
         "flags": 1, "superscript": True, "bbox": [0, 0, 1, 1]}
        for number in numbers
    ]
    if text:
        runs.append({"text": text, "font": "TimesNewRomanPS", "size": 12,
                     "flags": 0, "superscript": False})
    return {"page": ordinal, "runs": runs}


class SourceCoverageTests(unittest.TestCase):
    def test_missing_nonblank_page_breaks_span_and_context(self):
        pages = [source(1, "GÊNESIS\n1 1Texto. 2Outro."),
                 source(3, "3Mais. 4Fim."),
                 source(4, "ÊXODO\n1 1Início. 2Fim.")]
        layouts = [layout(1, 1, 2), layout(2, text="Continuation"),
                   layout(3, 3, 4), layout(4, 1, 2)]
        review = []
        refs, counts = canonical_audit(layouts, pages, review=review)
        self.assertEqual([(r["book"], r["verse"], r["status"]) for r in refs],
                         [("Gênesis", 1, "candidate"),
                          ("Gênesis", 2, "ambiguous"),
                          ("Êxodo", 1, "candidate"),
                          ("Êxodo", 2, "candidate")])
        self.assertEqual(counts["reason_missing_source_page"], 1)
        self.assertEqual(counts["reason_missing_book"], 2)
        self.assertEqual(review[0], {"page": 3, "book": None, "chapter": 0,
                                    "reason": "missing_book", "count": 2,
                                    "first_offset": 0, "first_marker": "verse",
                                    "first_number": 3})
        self.assertEqual(review[1]["page"], 2)
        self.assertEqual(review[1]["reason"], "missing_source_page")
        self.assertEqual([s["unit_id"] for s in refs[1]["spans"]], [1])

    def test_blank_pdf_page_is_not_a_gap(self):
        pages = [source(1, "GÊNESIS\n1 1Texto."), source(3, "2Outro.")]
        layouts = [layout(1, 1), layout(2), layout(3, 2)]
        refs, counts = canonical_audit(layouts, pages)
        self.assertEqual([r["status"] for r in refs], ["candidate", "candidate"])
        self.assertNotIn("reason_missing_source_page", counts)
        require_complete_source(audit(layouts, pages))

    def test_source_without_layout_is_quarantined(self):
        pages = [source(1, "GÊNESIS\n1 1Texto."),
                 source(2, "2Outro."), source(3, "3Mais.")]
        layouts = [layout(1, 1), layout(3, 3)]
        refs, counts = canonical_audit(layouts, pages)
        self.assertEqual(len(refs), 1)
        self.assertEqual(refs[0]["status"], "ambiguous")
        self.assertEqual(counts["reason_missing_layout_page"], 1)
        report = audit(layouts, pages)
        self.assertEqual(report["missing_layout_pages"], [2])
        with self.assertRaisesRegex(ValueError, "missing layout pages \\[2\\]"):
            require_complete_source(report)

    def test_trailing_missing_source_invalidates_last_reference(self):
        pages = [source(1, "GÊNESIS\n1 1Texto.")]
        refs, _ = canonical_audit([layout(1, 1), layout(2, text="Continuation")], pages)
        self.assertEqual(refs[0]["status"], "ambiguous")

    def test_trailing_source_without_layout_invalidates_last_reference(self):
        pages = [source(1, "GÊNESIS\n1 1Texto."), source(2, "Continuation")]
        refs, _ = canonical_audit([layout(1, 1)], pages)
        self.assertEqual(refs[0]["status"], "ambiguous")

    def test_report_distinguishes_blank_and_nonblank_pages(self):
        report = audit([layout(1), layout(2, text="Non-marker text")], [])
        self.assertEqual(report["missing_pages"], [
            {"page": 1, "markers": 0, "has_text": False},
            {"page": 2, "markers": 0, "has_text": True},
        ])
        self.assertEqual(report["counts"]["missing_nonblank_pages"], 1)
        with self.assertRaisesRegex(ValueError, "missing source pages \\[2\\]"):
            require_complete_source(report)


if __name__ == "__main__":
    unittest.main()
