"""Import reviewed, openly licensed Portuguese patristic editions."""
import argparse
import gzip
import io
import importlib.util
import json
import pathlib
import re
import subprocess

from lxml import html

spec = importlib.util.spec_from_file_location("portuguese_import", pathlib.Path(__file__).with_name("import-portuguese.py"))
portuguese = importlib.util.module_from_spec(spec)
spec.loader.exec_module(portuguese)
base = portuguese.base
LICENSE = "https://creativecommons.org/licenses/by/4.0/"
ORIGIN = "https://didasteia.com.br"
BOOKS = [
    ("cirilo", "IV/catequeses-pre-batismais", "Catequeses Pré-batismais", "Catequeses pré-batismais — São Cirilo de Jerusalém · Português", 28, "8e6784c52f2725d02c7c6440acd90293b5317a1af4d6692cdc703858b1d6de96"),
    ("mistagogicas", "IV/catequeses-mistagogicas", "Catequeses Mistagógicas", "Catequeses mistagógicas — São Cirilo de Jerusalém · Português", 5, "522a0d1895db242cf53c07d85dfbb3f007a83a5182375e28051a9b353dee7f4e"),
    ("trindade", "V/a-trindade", "A Trindade", "A Trindade — Santo Agostinho · Português", 238, "f88b69d6ea15e7bdfa7726f192b3828e3fe4cdb43dd69029e21a46d724d7da30"),
    ("cidade", "V/a-cidade-de-deus", "A Cidade de Deus", "A Cidade de Deus — Santo Agostinho · Português", 677, "7b4b3955565f6f151131f6dd1e172fdea78f93f744f0f770948bb42000aea436"),
]

# Reviewed original HTML snapshots, uploaded privately because the source rejects CI downloads.
# Each snapshot is verified byte-for-byte before parsing and archived with its original URL.
SNAPSHOTS = {
    "cirilo": ("7aab7b6e3229ae70ee7b445bde0094545bb0fa8b7446bd74ffe1f9484357a3bc", 4),
    "mistagogicas": ("16a4ad9ee61f070e741ecde25dfe24fff9c5b012270e15e6130cb70751bd124c", 1),
    "trindade": ("1fd035a20a15a19e56066cb3ba58457d066e587c481b8632f3d9e3b577226cb8", 6),
    "cidade": ("1c67cac117651d2e989a807f5669842b8182febd0e159c62b1aa21d3a6105c67", 15),
}

def reviewed_snapshot(cloud, slug):
    digest, chunks = SNAPSHOTS[slug]
    prefix = f"/r2/buckets/{base.BUCKET}/objects/scriptorium/reviewed/didasteia/{digest}.html.gz"
    packed = b"".join(cloud.request(prefix if chunks == 1 else f"{prefix}.{n}") for n in range(chunks))
    with gzip.GzipFile(fileobj=io.BytesIO(packed)) as archive:
        raw = archive.read(5_000_001)
    if len(raw) > 5_000_000 or base.sha(raw) != digest:
        raise ValueError("Reviewed snapshot hash mismatch")
    return raw

def clean(element):
    return " ".join(element.text_content().split())

def parse_source(raw, book, review=False):
    slug, _, expected, _, count, digest = book
    if len(raw) > 5_000_000:
        raise ValueError("Oversized source")
    root = html.fromstring(raw, parser=html.HTMLParser(encoding="utf-8"))
    articles = root.xpath('//article[@class="texto"]')
    if len(articles) != 1:
        raise ValueError("Unexpected source article")
    article = articles[0]
    titles = article.xpath('.//h1')
    licenses = article.xpath('.//p[@class="ficha-licenca"]')
    if len(titles) != 1 or clean(titles[0]) != expected or len(licenses) != 1 or not clean(licenses[0]).startswith("Licença CC BY 4.0:"):
        raise ValueError("Unexpected title or license")
    sections = article.xpath('.//section[@class="capitulo"]')
    if len(sections) != count:
        raise ValueError("Unexpected section count")
    units = []
    volume = ""
    for index, section in enumerate(sections, 1):
        headings = section.xpath('./h2')
        if section.get("id") != f"cap-{index}" or not headings:
            raise ValueError("Unexpected section structure")
        title = clean(headings[0])
        if re.match(r"^Livro [IVXLCDM]+\b", title):
            volume = re.match(r"^Livro [IVXLCDM]+\b", title).group()
        # The source omits the Book VIII heading, but includes its prefaces and chapters 1–10.
        if slug == "trindade" and index == 106:
            volume = "Livro VIII"
        chapter = re.match(r"^Capítulo \d+", title)
        label = (volume + " / " if volume and not title.startswith("Livro ") else "") + (chapter.group() if chapter else title.split(" — ")[0])
        if slug == "trindade" and index == 106:
            label = "Livro VIII / Prefácio"
        parts = [clean(child) for child in section if child.tag in ("h2", "p", "blockquote")]
        if len(parts) != len(section) or not all(parts):
            raise ValueError("Unexpected source content")
        portuguese.split_chapter(parts, label, units)
    actual = base.sha(base.encoded(units))
    if not review and actual != digest:
        raise ValueError("Source text differs from reviewed edition")
    return units, actual

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--local-dir", type=pathlib.Path)
    parser.add_argument("--review", action="store_true")
    args = parser.parse_args()
    if args.apply and (args.review or args.local_dir):
        raise ValueError("Production requires pinned reviewed content")
    cloud = base.Cloud() if args.apply else None
    owner = None
    if cloud:
        rows = cloud.select("SELECT e.owner_id FROM scriptorium_editions e JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id WHERE e.id=? AND w.kind='bible' AND w.title='Bíblia de Jerusalém'", [base.BIBLE])
        if len(rows) != 1:
            raise RuntimeError("Existing Bible owner anchor not found")
        owner = rows[0]["owner_id"]
    failed = []
    for book in BOOKS:
        slug, path, _, title, count, _ = book
        url = f"{ORIGIN}/textos/{path}"
        try:
            raw = reviewed_snapshot(cloud, slug) if cloud else (args.local_dir / (slug + ".html")).read_bytes() if args.local_dir else subprocess.run(["curl", "--fail", "--silent", "--show-error", "--max-time", "60", "--max-filesize", "5000000", "--proto", "=https", url], check=True, capture_output=True).stdout
            units, digest = parse_source(raw, book, args.review)
            if cloud:
                metadata = {"id":slug, "title":title, "language":"pt", "label":"Didasteia · português · CC BY 4.0", "catalogUrl":url, "permissionBasis":"CC-BY-4.0", "licenseUrl":LICENSE, "attribution":"Didasteia — " + url, "evidence":url + " | licença no próprio texto; tradução da fonte; revisão não acadêmica", "parserVersion":"didasteia-html-v1", "contentType":"text/html; charset=utf-8", "batchSize":12}
                base.publish(cloud, owner, metadata, url, raw, units)
            else:
                print(json.dumps({"title":title,"sections":count,"units":len(units),"characters":sum(len(u["body"]) for u in units),"unitsSha256":digest,"sourceSha256":base.sha(raw)},ensure_ascii=False),flush=True)
        except Exception as error:
            failed.append(slug)
            print(f"Import {slug} failed: {type(error).__name__}: {error}",flush=True)
    if failed:
        raise SystemExit("Failed editions: " + str(failed))

if __name__ == "__main__":
    main()
