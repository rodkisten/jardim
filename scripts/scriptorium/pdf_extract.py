"""Shared Poppler extraction for Scriptorium and Alexandria."""
import pathlib
import subprocess

def extract_text(source: pathlib.Path) -> str:
    """Preserve Poppler layout and physical page delimiters."""
    return subprocess.run(
        ["pdftotext", "-layout", "-enc", "UTF-8", str(source), "-"],
        check=True, stdout=subprocess.PIPE, timeout=120,
    ).stdout.decode("utf-8")
