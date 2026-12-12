import unittest
from bible_chapter_evidence import recover_chapters

class ChapterEvidenceTests(unittest.TestCase):
    def test_explicit(self):
        page = {"runs": [{"text": "3", "font": "TimesNewRomanPS-BoldMT", "flags": 16, "size": 14, "superscript": False}]}
        matches = [{"number": 1, "offset": 2}, {"number": 2, "offset": 9}]
        self.assertEqual(recover_chapters(page, "3\n1texto\n2texto", matches, [])[0]["number"], 3)
        self.assertEqual(recover_chapters(page, "3\n1texto\n2texto", matches[:1], []), [])
        self.assertEqual(recover_chapters(page, "3\n1texto\n2texto", matches, [{"offset": 0}]), [])
        self.assertEqual(recover_chapters({"runs": []}, "3\n1texto\n2texto", matches, []), [])
