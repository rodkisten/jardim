"""Import page-level text without claiming unverified verse boundaries."""
import argparse
import json
import os
import pathlib
import subprocess
import tempfile
import urllib.request
import urllib.parse

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("edition")
    parser.add_argument("--origin", default="https://jardim.migos.club")
    args = parser.parse_args()
    headers = {"Cookie": os.environ["SCRIPTORIUM_SESSION_COOKIE"]}
    base = args.origin.rstrip("/") + "/faith/scriptorium"
    with tempfile.TemporaryDirectory() as directory:
        source = pathlib.Path(directory) / "original.pdf"
        query = urllib.parse.urlencode({"edition": args.edition})
        with urllib.request.urlopen(urllib.request.Request(base + "/original?" + query, headers=headers), timeout=120) as response:
            source.write_bytes(response.read(32 * 1024 * 1024 + 1))
        if source.stat().st_size > 32 * 1024 * 1024:
            raise ValueError("PDF too large")
        raw = subprocess.run(["pdftotext", "-layout", "-enc", "UTF-8", str(source), "-"], check=True, capture_output=True).stdout.decode("utf-8")
        units = [{"reference": f"Página {i}", "ordinal": i, "sourcePage": i, "body": page.strip()} for i, page in enumerate(raw.split("\f"), 1) if page.strip()]
        if not units or any(len(unit["body"]) > 32000 for unit in units):
            raise ValueError("Invalid extracted pages")
        for offset in range(0, len(units), 50):
            batch = units[offset:offset+50]
            request = urllib.request.Request(base + "/import", data=json.dumps({"edition": args.edition, "units": batch}, ensure_ascii=False).encode(), headers={**headers, "Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(request, timeout=120) as response:
                result = json.load(response)
            print(json.dumps({"processed": offset + len(batch), "total": len(units), "result": result}), flush=True)

if __name__ == "__main__":
    main()
