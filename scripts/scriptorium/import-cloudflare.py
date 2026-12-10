"""Import an immutable R2 PDF into D1 by physical page."""
import hashlib
import json
import os
import subprocess
import tempfile
import urllib.request
import urllib.parse
import uuid
from pathlib import Path

account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
token = os.environ["CLOUDFLARE_API_TOKEN"]
edition = str(uuid.UUID(os.environ["EDITION"]))
base = f"https://api.cloudflare.com/client/v4/accounts/{account}"
database = "83d55918-db72-4dd4-8f5d-08d15df2c009"

def request(path, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(base + path, data=data, headers={
        "Authorization": f"Bearer {token}", "Content-Type": "application/json"
    })
    with urllib.request.urlopen(req, timeout=120) as response:
        return response.read()

def query(payload):
    result = json.loads(request(f"/d1/database/{database}/query", payload))
    if not result["success"] or not all(r["success"] for r in result["result"]):
        raise RuntimeError("D1 query failed")
    return result["result"]

rows = query({"sql": "SELECT owner_id, source_key, source_sha256 FROM scriptorium_editions WHERE id=?", "params": [edition]})[0]["results"]
if len(rows) != 1:
    raise RuntimeError("Edition not found")
row = rows[0]
owner = row["owner_id"]
key = urllib.parse.quote(row["source_key"], safe="")
with tempfile.TemporaryDirectory() as directory:
    pdf = Path(directory) / "original.pdf"
    pdf.write_bytes(request(f"/r2/buckets/jardim-media/objects/{key}"))
    if hashlib.sha256(pdf.read_bytes()).hexdigest() != row["source_sha256"]:
        raise RuntimeError("Source digest mismatch")
    raw = subprocess.check_output(["pdftotext", "-layout", "-enc", "UTF-8", str(pdf), "-"]).decode("utf-8")
pages = [(i, p.strip()) for i, p in enumerate(raw.split("\f"), 1) if p.strip()]
if not pages or any(len(p) > 32000 for _, p in pages):
    raise RuntimeError("Invalid extracted pages")
existing = query({"sql": "SELECT ordinal, reference, body, source_page FROM scriptorium_units WHERE edition_id=? AND owner_id=?", "params": [edition, owner]})[0]["results"]
expected = dict(pages)
for unit in existing:
    i = unit["ordinal"]
    if expected.get(i) != unit["body"] or unit["reference"] != f"Página {i}" or unit["source_page"] != i:
        raise RuntimeError("Existing edition uses different segmentation")
for offset in range(0, len(pages), 20):
    batch = [{"sql": "INSERT INTO scriptorium_units(owner_id,edition_id,reference,ordinal,body,source_page) VALUES(?,?,?,?,?,?) ON CONFLICT(edition_id,ordinal) DO NOTHING", "params": [owner, edition, f"Página {i}", str(i), body, str(i)]} for i, body in pages[offset:offset+20]]
    query({"batch": batch})
    print(f"Processed {min(offset+20,len(pages))}/{len(pages)}", flush=True)
count = query({"sql": "SELECT count(*) AS n FROM scriptorium_units WHERE edition_id=? AND owner_id=?", "params": [edition, owner]})[0]["results"][0]["n"]
if count != len(pages):
    raise RuntimeError("Final count mismatch")
print(f"Verified {count} imported pages")
