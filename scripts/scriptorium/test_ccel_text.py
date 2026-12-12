import unittest
from ccel_text import parse_ccel


class CCELTextTests(unittest.TestCase):
    def test_select_five_books(self):
        source = ("Title: ANF01\nRights: Public Domain\nOther matter\nAgainst Heresies: Book III\nhttp://example.invalid\n" +
                  "\n\n".join("Against Heresies: Book " + n + "\n_______________\n\nText " + n for n in ["I", "II", "III", "IV", "V"]) +
                  "\n\nFragments from the Lost Writings of Irenæus\n_______________\nOther work")
        book = {"header": "ANF01", "selection": "irenaeus-five-books", "minChars": 1}
        units = parse_ccel(source.encode(), book)
        self.assertEqual(len(units), 5)
        self.assertTrue(units[-1]["reference"].endswith("Book V"))
        self.assertNotIn("Other work", str(units))
        with self.assertRaises(ValueError):
            parse_ccel(source.replace("Rights: Public Domain", "Rights: Copyright").encode(), book)

    def test_reject_missing_book(self):
        with self.assertRaises(ValueError):
            parse_ccel(b"Title: ANF01\nRights: Public Domain\nAgainst Heresies: Book I", {"header": "ANF01", "selection": "irenaeus-five-books", "minChars": 1})

    def test_collection_headings(self):
        source = b"Title: Collection\nRights: Public Domain\n\n  Lecture I.\nText\n\n  Lecture II.\nText"
        book = {"header": "Collection", "required": ["Lecture II."], "minChars": 1,
                "headingPattern": r"Lecture [IV]+\."}
        units = parse_ccel(source, book)
        self.assertEqual([u["reference"] for u in units if u["reference"].startswith("CAPÍTULO")],
                         ["CAPÍTULO · Lecture I.", "CAPÍTULO · Lecture II."])
