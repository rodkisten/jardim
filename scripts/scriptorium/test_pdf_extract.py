"""Regression tests for the shared Poppler adapter."""
import pathlib
import subprocess
import unittest
from unittest.mock import patch

from pdf_extract import extract_text

class PdfExtractTest(unittest.TestCase):
    @patch("pdf_extract.subprocess.run")
    def test_preserves_page_boundaries(self, run):
        run.return_value.stdout = "Fé\f\fRazão\f".encode("utf-8")
        self.assertEqual(extract_text(pathlib.Path("book.pdf")), "Fé\f\fRazão\f")
        run.assert_called_once_with(
            ["pdftotext", "-layout", "-enc", "UTF-8", "book.pdf", "-"],
            check=True, stdout=subprocess.PIPE, timeout=120,
        )

    @patch("pdf_extract.subprocess.run")
    def test_propagates_failure(self, run):
        run.side_effect = subprocess.CalledProcessError(1, ["pdftotext"])
        with self.assertRaises(subprocess.CalledProcessError):
            extract_text(pathlib.Path("book.pdf"))

if __name__ == "__main__":
    unittest.main()
