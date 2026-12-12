"""Parse verified Gutenberg editions into bounded, lossless Scriptorium units."""
import re

MAX_BYTES = 8_000_000
MAX_UNIT = 12_000
BOOKS = "I II III IV V VI VII VIII IX X XI XII XIII".split()
MARKER = r"^\*\*\* (START|END) OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*\*\*\*\s*$"


def parse_text(raw: bytes, edition: dict) -> list[dict]:
    """Keep all source text between Gutenberg markers; never truncate a book."""
    if len(raw) > MAX_BYTES:
        raise ValueError("Source exceeds byte limit")
    text = raw.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    markers = list(re.finditer(MARKER, text, re.MULTILINE))
    if [m.group(1) for m in markers] != ["START", "END"]:
        raise ValueError("Missing or ambiguous Gutenberg boundaries")
    if not re.search(r"\[eBook #" + str(edition["id"]) + r"\]", text[:markers[0].start()], re.I):
        raise ValueError("Wrong Gutenberg edition")
    body = text[markers[0].end():markers[1].start()].strip()
    if len(body) < edition["minChars"]:
        raise ValueError("Source unexpectedly short")
    book_headings = re.findall(r"^BOOK ([IVX]+)\s*$", body, re.MULTILINE)
    if edition.get("requiredBooks") and book_headings != BOOKS:
        raise ValueError("Expected all thirteen books in order")
    if names := edition.get("expectedNamedBooks"):
        pattern = r"BOOK (" + "|".join(re.escape(name) for name in names) + r")\.(?:\[\d+\])?"
        headings = re.findall(r"^[ \t]*" + pattern + r"[ \t]*$", body, re.M)
        if headings != names:
            raise ValueError("Named book boundaries not verified")
        body = re.sub(r"(?m)^[ \t]*(" + pattern + r")[ \t]*$", r"\n\n\1\n\n", body)
        return split_units(body, lambda value: re.fullmatch(pattern, value))
    return split_units(body)


def split_units(body: str, header_pattern=None) -> list[dict]:
    """Segment the complete text while preserving non-whitespace coverage."""
    units = []
    section = "Front matter"
    part = 1
    buffer = []

    def flush():
        nonlocal part
        if buffer:
            value = "\n\n".join(buffer)
            reference = f"{section} · {part}"
            if part == 1 and section != "Front matter":
                reference = "CAPÍTULO · " + section
            units.append({"ordinal": len(units), "reference": reference, "body": value})
            part += 1
            buffer.clear()

    for paragraph in re.split(r"\n[ \t]*\n+", body):
        paragraph = paragraph.strip()
        if not paragraph:
            continue
        if (header_pattern or (lambda value: re.fullmatch(r"(?:BOOK|CHAPTER) [IVXLCDM0-9]+[.]?|(?i:Introduction|Appendix|Notes)", value)))(paragraph):
            flush()
            section, part = paragraph, 1
        # Page-sized pieces are safe for D1 and keep every character of long paragraphs.
        while len(paragraph) > MAX_UNIT:
            flush()
            units.append({"ordinal": len(units), "reference": f"{section} · {part}", "body": paragraph[:MAX_UNIT]})
            part += 1
            paragraph = paragraph[MAX_UNIT:]
        if paragraph:
            if sum(len(p) + 2 for p in buffer) + len(paragraph) > MAX_UNIT:
                flush()
            buffer.append(paragraph)
    flush()
    if not units or len(units) > 700:
        raise ValueError("Invalid unit count")
    # Verify normalized non-whitespace content, including front matter and footnotes.
    compact = lambda s: re.sub(r"\s+", "", s)
    if compact(body) != compact("".join(unit["body"] for unit in units)):
        raise ValueError("Text coverage mismatch")
    return units
