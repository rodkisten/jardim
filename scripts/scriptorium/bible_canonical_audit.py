"""Build canonical candidates using aligned verse evidence only."""
from bible_sequence import SINGLE_CHAPTER, validate_pages
from bible_spans import build_spans
from bible_layout_audit import has_source_text, markers
from bible_layout_events import verse_evidence
from bible_alignment import recover
from bible_chapter_evidence import recover_chapters

def source_gap(reason):
    return {"kind": "source_gap", "offset": 0, "number": 0, "gap_reason": reason}

def rejection_review(events, limit=30):
    """Rank ambiguous locations without logging source text."""
    groups = {}
    for event in events:
        if event["status"] == "candidate":
            continue
        reason = event.get("reason") or "unknown"
        key = (event["page"], event.get("book"), event.get("chapter"), reason)
        if key not in groups:
            groups[key] = {"page": key[0], "book": key[1], "chapter": key[2],
                           "reason": reason, "count": 0, "first_offset": event["offset"],
                           "first_marker": event["kind"], "first_number": event.get("number")}
        groups[key]["count"] += 1
    return sorted(groups.values(), key=lambda g: (-g["count"], g["page"], g["first_offset"]))[:limit]

def canonical_audit(layout_pages, source_pages, *, review=None):
    sources = {p["ordinal"]: p for p in source_pages}
    def events():
        pending = iter(sorted(sources))
        next_source = next(pending, None)
        for page in layout_pages:
            ordinal = page["page"]
            while next_source is not None and next_source < ordinal:
                yield next_source, [source_gap("missing_layout_page")]
                next_source = next(pending, None)
            if next_source == ordinal:
                next_source = next(pending, None)
            if ordinal not in sources:
                # Empty PDF pages are intentionally omitted by the page importer.
                yield ordinal, [source_gap("missing_source_page")] if has_source_text(page) else []
                continue
            candidates = markers.candidates(sources[ordinal]["body"])
            evidence = list(verse_evidence(page))
            matches, unresolved = recover(evidence, candidates)
            boundaries = [c for c in candidates if c["kind"] in ("book", "chapter")]
            def followed_by_two(first, second):
                return (first["number"] == 1 and second is not None
                        and second["number"] == 2 and not second.get("part")
                        and not any(first["offset"] < b["offset"] <= second["offset"] for b in boundaries))

            # A fused token must align to superscript verse one and be followed by
            # independently aligned verse two. Never use an isolated digit as a chapter.
            confirmed = []
            fused_boundaries = []
            for index, match in enumerate(matches):
                if "fused_chapter" in match:
                    following = matches[index + 1] if index + 1 < len(matches) else None
                    if not followed_by_two(match, following):
                        unresolved += 1
                        continue
                    fused_boundaries.append({"kind": "chapter", "number": match["fused_chapter"],
                                             "offset": match["source_offset"], "chapter_anchor": True})
                confirmed.append(match)
            matches = confirmed
            boundaries.extend(fused_boundaries)
            boundaries.extend(recover_chapters(page, sources[ordinal]["body"], matches, boundaries))
            boundaries.sort(key=lambda marker: marker["offset"])
            for left, right in zip(matches, matches[1:]):
                if right["number"] == left["number"] + 1 and not right.get("part"):
                    left["recovery_anchor"] = True

            # A chapter boundary must precede a structurally aligned verse one.
            accepted = []
            for index, boundary in enumerate(boundaries):
                if boundary["kind"] == "book":
                    accepted.append(boundary)
                    # Some book openings omit the printed chapter one (e.g. Luke).
                    # Infer it only directly after the book heading and before a
                    # consecutive aligned verse pair, with no explicit boundary.
                    if boundary["book"] not in SINGLE_CHAPTER:
                        following = [m for m in matches if m["offset"] >= boundary["offset"]][:2]
                        next_boundary = boundaries[index + 1]["offset"] if index + 1 < len(boundaries) else float("inf")
                        first_source = next((c for c in candidates if c["kind"] == "verse"
                                             and c["offset"] >= boundary["offset"]), None)
                        if (len(following) == 2 and following[1]["offset"] < next_boundary
                                and following[0]["offset"] - boundary["offset"] <= 256
                                and first_source and first_source["offset"] == following[0]["offset"]
                                and followed_by_two(*following)):
                            accepted.append({"kind": "chapter", "number": 1,
                                             "offset": following[0]["offset"], "chapter_anchor": True})
                    continue
                if boundary.get("psalm_heading") or boundary.get("chapter_anchor"):
                    accepted.append(boundary)
                    continue
                following = next((m for m in matches if m["offset"] >= boundary["offset"]), None)
                if following and following["number"] == 1:
                    subsequent = next((m for m in matches if m["offset"] > following["offset"]), None)
                    accepted.append({**boundary, "chapter_anchor": followed_by_two(following, subsequent)})
            # Preserve aligned markers but bound spans at unresolved candidates and page edges.
            if unresolved:
                accepted.append({"kind": "barrier", "number": 0, "offset": 0})
                matched_offsets = {m.get("source_offset", m["offset"]) for m in matches}
                accepted.extend({"kind": "barrier", "number": 0, "offset": c["offset"]} for c in candidates if c["kind"] == "verse" and c["offset"] not in matched_offsets)
                accepted.append({"kind": "barrier", "number": 0, "offset": len(sources[ordinal]["body"].encode("utf-16-le")) // 2})
            yield ordinal, sorted(accepted + matches, key=lambda m: (m["offset"], {"book":0,"chapter":1,"barrier":2,"verse":3}.get(m["kind"],4)))
        while next_source is not None:
            yield next_source, [source_gap("missing_layout_page")]
            next_source = next(pending, None)
    validated = list(validate_pages(events()))
    if review is not None:
        review.extend(rejection_review(validated))
    return build_spans(sorted(sources.values(), key=lambda p: p["ordinal"]), validated)
