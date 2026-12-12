"""Read-only alignment audit over layout JSONL and stored page records."""
import importlib.util
from pathlib import Path
from collections import Counter
from bible_layout_events import verse_evidence
from bible_alignment import recover

spec = importlib.util.spec_from_file_location("markers", Path(__file__).with_name("bible-markers.py"))
markers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(markers)

def has_source_text(page):
    return any(run["text"].strip() for run in page["runs"])

def audit(layout_pages, source_pages):
    sources = {page["ordinal"]: page for page in source_pages}
    counts = Counter()
    failures = []
    missing_pages = []
    seen = set()
    for page in layout_pages:
        ordinal = page["page"]
        if ordinal in seen:
            raise ValueError("Duplicate layout page")
        seen.add(ordinal)
        evidence = list(verse_evidence(page))
        counts["pages"] += 1
        counts["markers"] += len(evidence)
        if ordinal not in sources:
            counts["missing_pages"] += 1
            has_text = has_source_text(page)
            missing_pages.append({"page": ordinal, "markers": len(evidence), "has_text": has_text})
            if has_text:
                counts["missing_nonblank_pages"] += 1
            counts["unresolved"] += len(evidence)
            continue
        matches, unresolved = recover(evidence, markers.candidates(sources[ordinal]["body"]))
        counts["aligned"] += len(matches)
        counts["unresolved"] += unresolved
        if unresolved:
            failures.append({"page": ordinal, "markers": len(evidence), "unresolved": unresolved})
    missing_layout_pages = sorted(sources.keys() - seen)
    counts["missing_layout_pages"] = len(missing_layout_pages)
    return {"counts": dict(counts), "unresolved_pages": failures,
            "missing_pages": missing_pages, "missing_layout_pages": missing_layout_pages}

def require_complete_source(report):
    """Never reconcile a partial extraction against the existing index."""
    missing = [p["page"] for p in report["missing_pages"] if p["has_text"]]
    missing_layout = report["missing_layout_pages"]
    if missing or missing_layout:
        raise ValueError(f"Incomplete source coverage: missing source pages {missing}; "
                         f"missing layout pages {missing_layout}")
