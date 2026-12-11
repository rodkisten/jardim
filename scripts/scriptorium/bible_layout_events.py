"""Extract structural evidence without inventing canonical references."""
import re
from bible_typography import classify

def verse_evidence(page):
    for index, run in enumerate(page["runs"]):
        if classify(run) != "verse_marker":
            continue
        match = re.fullmatch(r"([1-9][0-9]{0,2})([abc]?)", run["text"].strip())
        if match is None:
            continue
        yield {
            "page": page["page"],
            "run_index": index,
            "kind": "verse",
            "number": int(match.group(1)),
            "part": match.group(2),
            "bbox": run["bbox"],
            "status": "candidate",
        }
