"""Build canonical candidates using aligned verse evidence only."""
from bible_sequence import validate_pages
from bible_spans import build_spans
from bible_layout_audit import markers
from bible_layout_events import verse_evidence
from bible_alignment import recover

def canonical_audit(layout_pages, source_pages):
    sources = {p["ordinal"]: p for p in source_pages}
    def events():
        for page in layout_pages:
            ordinal = page["page"]
            if ordinal not in sources:
                continue
            candidates = markers.candidates(sources[ordinal]["body"])
            evidence = list(verse_evidence(page))
            matches, unresolved = recover(evidence, candidates)
            for left, right in zip(matches, matches[1:]):
                if right["number"] == left["number"] + 1 and not right.get("part"):
                    left["recovery_anchor"] = True
            boundaries = [c for c in candidates if c["kind"] in ("book", "chapter")]
            # A chapter boundary must precede a structurally aligned verse one.
            accepted = []
            for boundary in boundaries:
                if boundary["kind"] == "book" or boundary.get("psalm_heading") or boundary.get("chapter_anchor"):
                    accepted.append(boundary)
                    continue
                following = next((m for m in matches if m["offset"] >= boundary["offset"]), None)
                if following and following["number"] == 1:
                    subsequent = next((m for m in matches if m["offset"] > following["offset"]), None)
                    intervening = any(following["offset"] < b["offset"] < subsequent["offset"] for b in boundaries) if subsequent else True
                    accepted.append({**boundary, "chapter_anchor": bool(subsequent and subsequent["number"] == 2 and not intervening)})
            # Preserve aligned markers but bound spans at unresolved candidates and page edges.
            if unresolved:
                accepted.append({"kind": "barrier", "number": 0, "offset": 0})
                accepted.extend({"kind": "barrier", "number": 0, "offset": c["offset"]} for c in candidates if c["kind"] == "verse" and c["offset"] not in {m["offset"] for m in matches})
                accepted.append({"kind": "barrier", "number": 0, "offset": len(sources[ordinal]["body"].encode("utf-16-le")) // 2})
            yield ordinal, sorted(accepted + matches, key=lambda m: (m["offset"], {"book":0,"chapter":1,"barrier":2,"verse":3}.get(m["kind"],4)))
    validated = list(validate_pages(events()))
    return build_spans(sorted(sources.values(), key=lambda p: p["ordinal"]), validated)
