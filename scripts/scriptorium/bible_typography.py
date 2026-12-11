"""Classify source runs using measured Jerusalem Bible typography.

These labels are evidence, not verified canonical references.
"""
import re
from collections import Counter

def classify(run):
    text = run["text"].strip()
    font = run["font"]
    size = run["size"]
    if not text:
        return "whitespace"
    if font.startswith("TimesNewRomanPS") and abs(size - 8.04) < 0.1:
        if re.fullmatch(r"[1-9][0-9]{0,2}[abc]?", text):
            return "verse_marker" if run["superscript"] else "small_number_candidate"
    if font.startswith("TimesNewRomanPS") and abs(size - 12) < 0.1:
        if run["flags"] & 16:
            return "heading_candidate"
        return "body"
    if font.startswith("Calibri"):
        return "layout_text"
    return "other"

def summarize(pages):
    counts = Counter()
    for page in pages:
        counts.update(classify(run) for run in page["runs"])
    return dict(counts)
