"""Explicit production import of reviewed public-domain Gutenberg and CCEL editions."""
import argparse
import hashlib
import json
import os
import pathlib
import urllib.error
import urllib.parse
import urllib.request
import uuid

from gutenberg_text import MAX_BYTES, parse_text
from ccel_text import parse_ccel

DATABASE = "83d55918-db72-4dd4-8f5d-08d15df2c009"
BUCKET = "jardim-media"
BIBLE = "9e8c6bed-b551-4580-90bb-501998f7ca43"
MANIFEST = pathlib.Path(__file__).with_name("gutenberg-editions.json")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def download(book):
    url = book.get("sourceUrl") or f"https://www.gutenberg.org/cache/epub/{book['id']}/pg{book['id']}.txt"
    opener = urllib.request.build_opener(NoRedirect())
    req = urllib.request.Request(url, headers={"Accept": "text/plain", "User-Agent": "Jardim-Alexandria/1.0"})
    with opener.open(req, timeout=60) as response:
        if response.headers.get_content_type() != "text/plain":
            raise ValueError("Unexpected source content type")
        raw = response.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Source exceeds byte limit")
    return url, raw


class Cloud:
    def __init__(self):
        self.base = "https://api.cloudflare.com/client/v4/accounts/" + os.environ["CLOUDFLARE_ACCOUNT_ID"]
        self.token = os.environ["CLOUDFLARE_API_TOKEN"]
        self.opener = urllib.request.build_opener(NoRedirect())

    def request(self, path, data=None, method="GET", content_type="application/json"):
        req = urllib.request.Request(self.base + path, data=data, method=method, headers={
            "Authorization": "Bearer " + self.token, "Content-Type": content_type,
        })
        with self.opener.open(req, timeout=120) as res:
            return res.read()

    def query(self, payload):
        result = json.loads(self.request(f"/d1/database/{DATABASE}/query", encoded(payload), "POST"))
        if not result.get("success") or not all(r.get("success") for r in result["result"]):
            raise RuntimeError("D1 query failed")
        return result["result"]

    def select(self, sql, params):
        return self.query({"sql": sql, "params": params})[0]["results"]

    def archive(self, key, original, content_type):
        path = f"/r2/buckets/{BUCKET}/objects/" + urllib.parse.quote(key, safe="/")
        try:
            current = self.request(path)
        except urllib.error.HTTPError as error:
            if error.code != 404:
                raise
            self.request(path, original, "PUT", content_type)
            current = self.request(path)
        if current != original:
            raise RuntimeError("Immutable R2 object differs")


def check_units(cloud, owner, edition, units):
    rows = []
    for offset in range(0, len(units) + 1, 25):
        rows.extend(cloud.select(
            "SELECT ordinal,reference,body FROM scriptorium_units WHERE owner_id=? AND edition_id=? AND ordinal>=? ORDER BY ordinal LIMIT 25",
            [owner, edition, str(offset)],
        ))
    count = cloud.select("SELECT COUNT(*) AS n FROM scriptorium_units WHERE owner_id=? AND edition_id=?", [owner, edition])[0]["n"]
    if count != len(units) or rows != units:
        raise RuntimeError("Stored reading units differ from verified source")


def publish(cloud, owner, book, url, raw, units):
    digest = sha(raw)
    source = f"scriptorium/{owner}/{digest}"
    catalog = book.get("catalogUrl") or f"https://www.gutenberg.org/ebooks/{book['id']}"
    provenance = {"version": 1, "sourceUrl": url, "catalogUrl": catalog,
        "sourceSha256": digest, "permissionBasis": book.get("permissionBasis", "public-domain"),
        "permissionEvidence": book["evidence"], "parserVersion": book.get("parserVersion", "ccel-text-v1" if book.get("sourceKind") == "ccel" else "gutenberg-text-v1"),
        "language": book["language"], "unitCount": len(units), "unitsSha256": sha(encoded(units))}
    if book.get("licenseUrl"):
        provenance["licenseUrl"] = book["licenseUrl"]
        provenance["attribution"] = book["attribution"]
    if book.get("selection"):
        provenance["selection"] = book["selection"]
    existing = cloud.select(
        "SELECT e.id,e.source_sha256,w.title FROM scriptorium_editions e JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id WHERE e.owner_id=? AND (e.source_sha256=? OR w.title=?)",
        [owner, digest, book["title"]],
    )
    if existing and (len(existing) != 1 or existing[0]["source_sha256"] != digest or existing[0]["title"] != book["title"]):
        raise RuntimeError("An existing edition conflicts; no replacement permitted")
    cloud.archive(source, raw, book.get("contentType", "text/plain; charset=utf-8"))
    cloud.archive(source + ".provenance.json", encoded(provenance), "application/json")
    if existing:
        edition = existing[0]["id"]
    else:
        edition = str(uuid.uuid5(uuid.NAMESPACE_URL, "jardim:edition:" + owner + ":" + digest))
        work = str(uuid.uuid5(uuid.NAMESPACE_URL, "jardim:work:" + owner + ":" + digest))
        statements = [
            {"sql": "INSERT INTO scriptorium_works(id,owner_id,title,kind) VALUES(?,?,?,'book')", "params": [work, owner, book["title"]]},
            {"sql": "INSERT INTO scriptorium_editions(id,owner_id,work_id,label,language,source_sha256,source_key) VALUES(?,?,?,?,?,?,?)", "params": [edition, owner, work, book["label"], book["language"], digest, source]},
        ]
        # One D1 batch publishes the complete edition atomically. No partial catalog entry.
        batch_size = min(16, max(1, book.get("batchSize", 8)))
        for offset in range(0, len(units), batch_size):
            group = units[offset:offset + batch_size]
            parameters = []
            for unit in group:
                parameters.extend([owner, edition, unit["reference"], str(unit["ordinal"]), unit["body"]])
            statements.append({"sql": "INSERT INTO scriptorium_units(owner_id,edition_id,reference,ordinal,body) VALUES " + ",".join(["(?,?,?,?,?)"] * len(group)), "params": parameters})
        if len(statements) > 100:
            raise RuntimeError("Too many statements for atomic import")
        cloud.query({"batch": statements})
    check_units(cloud, owner, edition, units)
    print(json.dumps({"title": book["title"], "editionId": edition, "units": len(units), "sourceSha256": digest, "verified": True}, ensure_ascii=False), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Publish reviewed editions to production")
    args = parser.parse_args()
    books = json.loads(MANIFEST.read_text(encoding="utf-8"))
    cloud = Cloud() if args.apply else None
    owner = None
    if cloud:
        rows = cloud.select("SELECT e.owner_id FROM scriptorium_editions e JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id WHERE e.id=? AND w.kind='bible' AND w.title='Bíblia de Jerusalém'", [BIBLE])
        if len(rows) != 1:
            raise RuntimeError("Existing Bible owner anchor not found")
        owner = rows[0]["owner_id"]
    failed = []
    for book in books:
        try:
            url, raw = download(book)
            units = parse_ccel(raw, book) if book.get("sourceKind") == "ccel" else parse_text(raw, book)
            if cloud:
                publish(cloud, owner, book, url, raw, units)
            else:
                print(json.dumps({"title": book["title"], "units": len(units), "sourceSha256": sha(raw), "reviewOnly": True}, ensure_ascii=False), flush=True)
        except Exception as error:
            # Never emit credentials or response bodies in workflow logs.
            failed.append(book["id"])
            print(f"Import {book['id']} failed: {type(error).__name__}: {error}", flush=True)
    if failed:
        raise SystemExit("Failed editions: " + str(failed))


if __name__ == "__main__":
    main()
