"""Read-only audit of candidate scripture references."""
import importlib.util
import json
import os
from pathlib import Path
from collections import Counter
import urllib.request
from bible_sequence import validate_pages
from bible_spans import build_spans

spec = importlib.util.spec_from_file_location("markers", Path(__file__).with_name("bible-markers.py"))
markers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(markers)

def load_pages():
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    url = f"https://api.cloudflare.com/client/v4/accounts/{account}/d1/database/83d55918-db72-4dd4-8f5d-08d15df2c009/query"
    cursor = 0
    while True:
        payload = {"sql": "SELECT id,ordinal,body FROM scriptorium_units WHERE edition_id=? AND ordinal>? ORDER BY ordinal LIMIT 20", "params": ["9e8c6bed-b551-4580-90bb-501998f7ca43", str(cursor)]}
        req = urllib.request.Request(url, data=json.dumps(payload).encode(), headers={"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"], "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as response:
            result = json.load(response)
        if not result["success"] or not result["result"][0]["success"]:
            raise RuntimeError("D1 read failed")
        rows = result["result"][0]["results"]
        if not rows:
            return
        yield from rows
        cursor = rows[-1]["ordinal"]

def main():
    pages = list(load_pages())
    events = list(validate_pages((p["ordinal"], markers.candidates(p["body"])) for p in pages))
    refs, counts = build_spans(pages, events)
    books = Counter(r["book"] for r in refs)
    keys = Counter((r["book"],r["chapter"],r["verse"],r["part"]) for r in refs)
    print(json.dumps({"pages":len(pages),"markers":len(events),"counts":counts,"books":dict(books),"missing_books":[b for b in markers.BOOKS if b not in books],"duplicate_references":sum(n-1 for n in keys.values()),"reference_status":dict(Counter(r["status"] for r in refs))}, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
