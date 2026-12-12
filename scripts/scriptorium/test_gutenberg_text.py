"""Gutenberg boundary and coverage regression tests."""
import unittest
from gutenberg_text import BOOKS, parse_text


def source(body):
    return ("Title: Fixture\n[eBook #1]\n*** START OF THE PROJECT GUTENBERG EBOOK Fixture ***\n"
            + body + "\n*** END OF THE PROJECT GUTENBERG EBOOK Fixture ***\nLicense").encode()


class GutenbergTextTests(unittest.TestCase):
    def test_complete_books(self):
        body = "\n\n".join("BOOK " + n + "\n\nParagraph " + n for n in BOOKS)
        result = parse_text(source(body), {"id": 1, "minChars": 1, "requiredBooks": 13})
        self.assertEqual(len(result), 13)
        self.assertEqual(result[-1]["reference"], "CAPÍTULO · BOOK XIII")
        self.assertIn("Paragraph XIII", result[-1]["body"])

    def test_wrong_edition_and_truncation(self):
        for spec in [{"id": 2, "minChars": 1}, {"id": 1, "minChars": 1000}, {"id": 1, "minChars": 1, "requiredBooks": 13}]:
            with self.assertRaises(ValueError):
                parse_text(source("Short text"), spec)

    def test_long_paragraph_no_loss(self):
        body = "x" * 25000
        result = parse_text(source(body), {"id": 1, "minChars": 1})
        self.assertEqual("".join(unit["body"] for unit in result), body)
        self.assertTrue(all(len(unit["body"]) <= 12000 for unit in result))

    def test_named_book_boundaries(self):
        body = "BOOK I.\n\n  BOOK FIRST.[1]\nARGUMENT.\n\ntext\n\n  BOOK SECOND.\n\nmore"
        spec = {"id": 1, "minChars": 1, "expectedNamedBooks": ["FIRST", "SECOND"]}
        result = parse_text(source(body), spec)
        self.assertEqual([u["reference"] for u in result if u["reference"].startswith("CAPÍTULO")],
                         ["CAPÍTULO · BOOK FIRST.[1]", "CAPÍTULO · BOOK SECOND."])
        with self.assertRaises(ValueError):
            parse_text(source(body.replace("BOOK SECOND.", "BOOK THIRD.")), spec)
