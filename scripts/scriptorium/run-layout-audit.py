"""Audit original PDF; optionally persist explicitly requested candidates."""
import argparse
import hashlib
import importlib.util
import json
import os
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path
import fitz
from bible_layout_audit import audit, markers, require_complete_source
from bible_canonical_audit import canonical_audit
from collections import Counter
from bible_index_export import validate_export

def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--persist-candidates", action="store_true")
    parser.add_argument("--inspect-pages", type=int, nargs="+")
    parser.add_argument("--inspect-reference", nargs=2, metavar=("BOOK", "CHAPTER"))
    parser.add_argument("--inspect-units", type=int, nargs="+")
    args = parser.parse_args()
    if args.inspect_units and args.persist_candidates:
        parser.error("unit inspection is read-only")
    if args.inspect_reference and args.persist_candidates:
        parser.error("reference inspection is read-only")
    if args.inspect_pages and args.persist_candidates:
        parser.error("inspection is read-only")
    source = load("source_audit", "audit-bible.py")
    layout = load("pdf_layout", "pdf-layout.py")
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    base = f"https://api.cloudflare.com/client/v4/accounts/{account}"
    key = "scriptorium/personal/2deaec3e7684cf9fe399fa11d7372c01c47ce74f2d33d7594f871d12a66e01bd"
    req = urllib.request.Request(base + "/r2/buckets/jardim-media/objects/" + urllib.parse.quote(key, safe=""), headers={"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"]})
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "original.pdf"
        with urllib.request.urlopen(req, timeout=120) as response:
            path.write_bytes(response.read())
        if hashlib.sha256(path.read_bytes()).hexdigest() != key.split("/")[-1]:
            raise RuntimeError("Source digest mismatch")
        with fitz.open(path) as document:
            pages = list(source.load_pages())
            if args.inspect_units:
                from bible_layout_events import verse_evidence
                from bible_alignment import recover
                for source_page in pages:
                    if source_page["id"] not in args.inspect_units:
                        continue
                    ordinal = source_page["ordinal"]
                    page = layout.extract_page(document[ordinal - 1])
                    candidates = markers.candidates(source_page["body"])
                    evidence = list(verse_evidence(page))
                    matches, unresolved = recover(evidence, candidates)
                    print(json.dumps({"unit": source_page["id"], "page": ordinal,
                        "candidates": candidates, "evidence": evidence,
                        "matches": matches, "unresolved": unresolved}, ensure_ascii=False))
                return
            if args.inspect_pages:
                import re
                for ordinal in args.inspect_pages:
                    if not 1 <= ordinal <= len(document):
                        parser.error("page outside PDF")
                    page = layout.extract_page(document[ordinal - 1])
                    body = next((p["body"] for p in pages if p["ordinal"] == ordinal), "")
                    print(json.dumps({"page": ordinal,
                        "headings": [dict(offset=m.start(), text=m.group()[:100]) for m in re.finditer(r"(?im)^.*(?:salmo|psalm).*$", body)],
                        "boundaries": [m for m in markers.candidates(body) if m["kind"] != "verse"],
                        "numeric_runs": [r for r in page["runs"] if re.fullmatch(r"[0-9() /–-]+", r["text"].strip()) and not r["superscript"]],
                        "heading_runs": [r for r in page["runs"] if re.search(r"salmo|psalm", r["text"], re.I)]}, ensure_ascii=False))
                return
            report = audit((layout.extract_page(page) for page in document), pages)
            print(json.dumps({"missing_source_pages": report["missing_pages"],
                              "missing_layout_pages": report["missing_layout_pages"]}))
            review = []
            refs, counts = canonical_audit((layout.extract_page(page) for page in document), pages, review=review)
            print(json.dumps({"canonical_review": review}, ensure_ascii=False))
            export = validate_export(refs, pages)
            if args.inspect_reference:
                book, chapter = args.inspect_reference
                chapter = int(chapter)
                selected = [r for r in refs if r["book"] == book and r["chapter"] == chapter]
                print(json.dumps({"book": book, "chapter": chapter, "references": selected, "exported_verses": sorted({r["verse"] for r in export if r["book"] == book and r["chapter"] == chapter})}, ensure_ascii=False))
                return
            print(json.dumps({"validated_export_candidates": len(export)}))
            if args.persist_candidates:
                require_complete_source(report)
                from bible_index_writer import persist
                print(json.dumps({"persisted_candidates": persist(export, "personal", "9e8c6bed-b551-4580-90bb-501998f7ca43")}))
            keys = Counter((r["book"], r["chapter"], r["verse"], r["part"]) for r in refs)
            usable = Counter(r["book"] for r in refs if r["status"] == "candidate")
            print(json.dumps({"missing_books": [b for b in markers.BOOKS if b not in usable], "candidate_books": dict(usable), "canonical_counts": counts, "books": dict(Counter(r["book"] for r in refs)), "statuses": dict(Counter(r["status"] for r in refs)), "duplicate_references": sum(n-1 for n in keys.values())}, ensure_ascii=False))
    print(json.dumps(report["counts"], indent=2))
    print("Pages with unresolved markers:", len(report["unresolved_pages"]))
    print(json.dumps(report["unresolved_pages"][:20], indent=2))

if __name__ == "__main__":
    main()
