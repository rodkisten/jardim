"""Validate reviewed textual units against a private PDF staging manifest."""
import argparse
import collections
import json
from pathlib import Path

def validate(manifest: dict, units: list) -> dict:
    """Report structural errors and duplicate references without rewriting text."""
    errors = []
    references = collections.Counter()
    pages = {p["page"] for p in manifest["pages"]}
    previous = -1
    for index, unit in enumerate(units):
        ordinal = unit.get("ordinal")
        reference = unit.get("reference")
        body = unit.get("body")
        if type(ordinal) is not int or ordinal <= previous:
            errors.append({"index": index, "error": "invalid ordinal"})
        else:
            previous = ordinal
        if not isinstance(reference, str) or not reference.strip() or len(reference) > 256:
            errors.append({"index": index, "error": "invalid reference"})
        else:
            references[reference] += 1
        if not isinstance(body, str) or not body.strip() or len(body) > 32000:
            errors.append({"index": index, "error": "invalid body"})
        if type(unit.get("sourcePage")) is not int or unit["sourcePage"] not in pages:
            errors.append({"index": index, "error": "invalid source page"})
    if not units:
        errors.append({"error": "empty edition"})
    duplicates = {ref: count for ref, count in references.items() if count > 1}
    return {"valid": not errors, "requiresDuplicateReview": bool(duplicates),
            "unitCount": len(units), "errors": errors, "duplicateReferences": duplicates}

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("units", type=Path)
    args = parser.parse_args()
    report = validate(json.loads(args.manifest.read_text(encoding="utf-8")),
                      json.loads(args.units.read_text(encoding="utf-8")))
    print(json.dumps(report, ensure_ascii=False))
    raise SystemExit(0 if report["valid"] and not report["requiresDuplicateReview"] else 1)

if __name__ == "__main__":
    main()
