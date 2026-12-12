"""Build candidate spans without crossing ambiguous markers."""
from collections import Counter

def build_spans(pages, events):
    by_page = {}
    for event in events:
        by_page.setdefault(event["page"], []).append(event)
    references = []
    counts = Counter()
    active = None
    for page in pages:
        ordinal = page["ordinal"]
        length = len(page["body"].encode("utf-16-le")) // 2
        cursor = 0
        def append(end):
            if active is not None and end > cursor:
                active["spans"].append({"unit_id": page["id"],
                    "start_offset": cursor, "end_offset": end})
        for event in by_page.get(ordinal, []):
            offset = event["offset"]
            if not cursor <= offset <= length:
                raise ValueError("Invalid marker offset")
            append(offset)
            cursor = offset
            if event["status"] != "candidate":
                counts["ambiguous"] += 1
                counts["barrier_" + event["kind"]] += 1
                reason = event.get("reason") or "unknown"
                counts["reason_" + reason] += 1
                counts["book_reason:" + str(event.get("book")) + ":" + reason] += 1
                if active is not None:
                    active["status"] = "ambiguous"
                    counts["interrupted_references"] += 1
                active = None
                continue
            active = None
            if event["kind"] == "verse":
                active = {"book": event["book"], "chapter": event["chapter"],
                    "verse": event["number"], "part": event.get("part", ""),
                    "status": "candidate", "spans": []}
                references.append(active)
                counts["candidate"] += 1
        append(length)
    return references, dict(counts)
