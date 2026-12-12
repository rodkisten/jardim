"""Read-only alignment audit over layout JSONL and stored page records."""
import importlib.util
from pathlib import Path
from collections import Counter
from bible_layout_events import verse_evidence
from bible_alignment import recover

spec = importlib.util.spec_from_file_location("markers", Path(__file__).with_name("bible-markers.py"))
markers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(markers)

def audit(layout_pages, source_pages):
    sources = {page["ordinal"]: page for page in source_pages}
    counts = Counter()
    failures = []
    missing_pages = []
    for page in layout_pages:
        ordinal = page["page"]
        evidence = list(verse_evidence(page))
        counts["pages"] += 1
        counts["markers"] += len(evidence)
        if ordinal not in sources:
            counts["missing_pages"] += 1
            missing_pages.append({"page": ordinal, "markers": len(evidence)})
            counts["unresolved"] += len(evidence)
            continue
        matches, unresolved = recover(evidence, markers.candidates(sources[ordinal]["body"]))
        counts["aligned"] += len(matches)
        counts["unresolved"] += unresolved
        if unresolved:
            failures.append({"page": ordinal, "markers": len(evidence), "unresolved": unresolved})
    return {"counts": dict(counts), "unresolved_pages": failures, "missing_pages": missing_pages}
