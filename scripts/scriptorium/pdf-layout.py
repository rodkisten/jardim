"""Extract positioned PDF text runs for offline structural analysis.

Usage: python pdf-layout.py source.pdf layout.jsonl
Requires PyMuPDF. Never modifies the original PDF.
"""
import argparse
import json
import os
import fitz

def extract_page(page):
    runs = []
    for block in page.get_text("dict", flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
        for line in block.get("lines", []):
            for span in line["spans"]:
                runs.append({
                    "text": span["text"],
                    "bbox": list(span["bbox"]),
                    "origin": list(span["origin"]),
                    "font": span["font"],
                    "size": span["size"],
                    "flags": span["flags"],
                    "superscript": bool(span["flags"] & 1),
                })
    return {"page": page.number + 1, "width": page.rect.width,
            "height": page.rect.height, "runs": runs}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source")
    parser.add_argument("output")
    args = parser.parse_args()
    with fitz.open(args.source) as document:
        fd = os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as output:
            for page in document:
                output.write(json.dumps(extract_page(page), ensure_ascii=False) + "\n")
        print(f"Extracted layout of {len(document)} pages")

if __name__ == "__main__":
    main()
