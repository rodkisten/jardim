"""Import reviewed Portuguese EPUBs without replacing existing English editions."""
import argparse
import importlib.util
import io
import json
import pathlib
import re
import subprocess
import xml.etree.ElementTree as ET
import zipfile

spec = importlib.util.spec_from_file_location("public_domain_import", pathlib.Path(__file__).with_name("import-gutenberg.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)

ORIGIN = "https://unesacra.com"
LICENSE = "https://creativecommons.org/licenses/by-nc-sa/4.0/"
BOOKS = [
    ("confissoes", "confissoes-de-santo-agostinho", "Confissões — Santo Agostinho · Português", "Confissões", 13, 1, 300000, "b88e44c746cf1bc0a864286bfdabfb09b2a001059b347a9b37a3286cdccc2999", "1.3"),
    ("imitacao-de-cristo", "imitacao-de-cristo", "Imitação de Cristo — Tomás de Kempis · Português", "Imitação de Cristo", 115, 1, 150000, "1a576822b40345e2a6328d066bf39853eed7a545d77c4885b5350e7ba68125dd", "1.3"),
    ("regra-de-sao-bento", "regra-de-sao-bento", "Regra de São Bento · Português", "Regra de São Bento", 74, 1, 40000, "01b015dba9da4ff8f5b7d1c9d467e9b74782fb5b2eabd0beacbd9fb5347acfd3", "1.4"),
]
MAX_BYTES = 4_000_000

def split_chapter(parts, title, units):
    chunk = []
    length = 0
    number = 1
    def flush():
        nonlocal chunk, length, number
        if not chunk:
            return
        reference = ("CAPÍTULO · " + title) if number == 1 else (title + " · " + str(number))
        units.append({"ordinal": len(units), "reference": reference, "body": "\n\n".join(chunk)})
        chunk, length, number = [], 0, number + 1
    for part in parts:
        if len(part) > 12000:
            raise ValueError("Unexpected oversized paragraph")
        if chunk and length + len(part) > 7200:
            flush()
        chunk.append(part)
        length += len(part) + 2
    flush()

def parse_epub(raw, book):
    slug, _, _, title, chapters, _, minimum, digest, version = book
    if len(raw) > MAX_BYTES or base.sha(raw) != digest:
        raise ValueError("Source digest differs from reviewed edition")
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        if len(archive.infolist()) > 300 or sum(i.file_size for i in archive.infolist()) > 8_000_000:
            raise ValueError("EPUB exceeds expansion limit")
        if archive.read("mimetype") != b"application/epub+zip":
            raise ValueError("Invalid EPUB")
        metadata = ET.fromstring(archive.read("OEBPS/content.opf"))
        metadata_text = " ".join(" ".join(metadata.itertext()).split())
        if metadata.findtext(".//{*}title") != title or metadata.findtext(".//{*}language") != "pt":
            raise ValueError("Wrong title or language")
        if LICENSE not in metadata_text or f"edição {version}" not in metadata_text or "Une Sacra" not in metadata_text or "Tradução automática por IA" not in metadata_text:
            raise ValueError("Unverified edition or license")
        names = [n for n in archive.namelist() if re.fullmatch(r"OEBPS/c\d+\.xhtml", n)]
        if len(names) != chapters or len(set(names)) != chapters:
            raise ValueError("Unexpected chapter count")
        units = []
        for index in range(1, chapters + 1):
            root = ET.fromstring(archive.read(f"OEBPS/c{index}.xhtml"))
            header = root.find(".//{*}body/{*}h1")
            heading = " ".join("".join(header.itertext()).split()) if header is not None else ""
            paragraphs = [" ".join("".join(p.itertext()).split()) for p in root.findall(".//{*}body/{*}p") if "pr" in p.attrib.get("class", "").split()]
            if not heading or not paragraphs or any(not p for p in paragraphs):
                raise ValueError(f"Missing chapter {index}")
            split_chapter(paragraphs, heading, units)
        if sum(len(u["body"]) for u in units) < minimum:
            raise ValueError("Insufficient source coverage")
        return units

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--local-dir", type=pathlib.Path)
    args = parser.parse_args()
    cloud = base.Cloud() if args.apply else None
    if args.apply and args.local_dir:
        raise ValueError("Production requires the reviewed HTTPS source")
    owner = None
    if cloud:
        rows = cloud.select("SELECT e.owner_id FROM scriptorium_editions e JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id WHERE e.id=? AND w.kind='bible' AND w.title='Bíblia de Jerusalém'", [base.BIBLE])
        if len(rows) != 1:
            raise RuntimeError("Existing Bible owner anchor not found")
        owner = rows[0]["owner_id"]
    for item in BOOKS:
        slug, page, title, _, chapters, _, _, digest, version = item
        url = f"{ORIGIN}/downloads/classicos-cristaos/{slug}/{slug}-pt-unesacra-com.epub"
        catalog = f"{ORIGIN}/pt/ler/classicos-cristaos/{page}/"
        if args.local_dir:
            raw = (args.local_dir / (slug + ".epub")).read_bytes()
        else:
            raw = subprocess.run(["curl", "--fail", "--silent", "--show-error", "--max-time", "60", "--max-filesize", str(MAX_BYTES), "--proto", "=https", url], check=True, capture_output=True).stdout
        units = parse_epub(raw, item)
        book = {"id":slug, "title":title, "language":"pt", "label":f"Une Sacra (unesacra.com) · versão {version} · português · tradução automática por IA · CC BY-NC-SA 4.0", "catalogUrl":catalog, "permissionBasis":"CC-BY-NC-SA-4.0", "licenseUrl":LICENSE, "attribution":"Une Sacra (unesacra.com)", "evidence":catalog + " | " + ORIGIN + "/pt/ajuda/licenca-e-citacao/ | original EPUB rights metadata; noncommercial, attribution, share-alike", "parserVersion":"unesacra-epub-v1", "contentType":"application/epub+zip"}
        if cloud:
            base.publish(cloud, owner, book, url, raw, units)
        else:
            print(json.dumps({"title":title,"chapters":chapters,"units":len(units),"characters":sum(len(u["body"]) for u in units),"sourceSha256":digest,"verified":True}, ensure_ascii=False))
if __name__ == "__main__":
    main()
