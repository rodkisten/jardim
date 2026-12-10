"""Extract a private PDF into a reviewable staging manifest, without guessing verses."""
import argparse
import hashlib
import json
import pathlib
import subprocess
import os

def extract(source: pathlib.Path, destination: pathlib.Path) -> None:
    """Preserve physical page boundaries and original extracted text."""
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    raw = subprocess.run(
        ["pdftotext", "-layout", "-enc", "UTF-8", str(source), "-"],
        check=True, capture_output=True,
    ).stdout.decode("utf-8")
    pages = raw.split("\f")
    if pages[-1] == "":
        pages.pop()
    manifest = {
        "schemaVersion": 1,
        "sourceSha256": digest,
        "pageCount": len(pages),
        "status": "requires-review",
        "pages": [{"page": i + 1, "text": text} for i, text in enumerate(pages)],
    }
    # Never overwrite an existing staging file or create a world-readable copy.
    fd = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as output:
        json.dump(manifest, output, ensure_ascii=False)
    print(json.dumps({"pageCount": len(pages), "sourceSha256": digest}))

def main() -> None:
    """Run extraction explicitly against a local, privately stored source."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=pathlib.Path)
    parser.add_argument("destination", type=pathlib.Path)
    args = parser.parse_args()
    extract(args.source, args.destination)

if __name__ == "__main__":
    main()
