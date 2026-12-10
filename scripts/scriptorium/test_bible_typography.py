import unittest
from bible_typography import classify, summarize

class TypographyTests(unittest.TestCase):
    def run_data(self, text, size=8.04, superscript=True, font="TimesNewRomanPSMT", flags=0):
        return dict(text=text, size=size, superscript=superscript, font=font, flags=flags)

    def test_verse(self):
        for value in ("1", "150", "4a", "4b"):
            self.assertEqual(classify(self.run_data(value)), "verse_marker")

    def test_plain_number(self):
        self.assertEqual(classify(self.run_data("12", superscript=False)), "small_number_candidate")
        self.assertEqual(classify(self.run_data("12", size=12)), "body")

    def test_non_numeric(self):
        for value in ("abc", "0", "1234", "1,2"):
            self.assertNotEqual(classify(self.run_data(value)), "verse_marker")

    def test_heading(self):
        self.assertEqual(classify(self.run_data("GÊNESIS", size=12, flags=16)), "heading_candidate")

    def test_layout(self):
        self.assertEqual(classify(self.run_data("header", font="Calibri")), "layout_text")

    def test_summary(self):
        self.assertEqual(summarize([{"runs":[self.run_data("1"), self.run_data(" ")]}]), {"verse_marker":1,"whitespace":1})
