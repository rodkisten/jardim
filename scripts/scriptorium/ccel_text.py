"""Extract historical public-domain CCEL transcriptions without website content."""
import re
from gutenberg_text import MAX_BYTES, split_units


def parse_ccel(raw: bytes, book: dict) -> list[dict]:
    if len(raw) > MAX_BYTES:
        raise ValueError("Source exceeds byte limit")
    text = raw.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    header = text[:1200]
    if not re.search(r"Rights:\s*Public Domain", header, re.I) or book["header"] not in header:
        raise ValueError("CCEL edition or rights statement differs")
    if book.get("selection") == "irenaeus-five-books":
        starts = list(re.finditer(r"^[ \t]*Against Heresies: Book ([IV]+)[ \t]*\n(?:[ \t]*\n)*[ \t]*_{10,}", text, re.M))
        ends = list(re.finditer(r"^[ \t]*Fragments from the Lost Writings of Iren[æa]us[ \t]*\n(?:[ \t]*\n)*[ \t]*_{10,}", text, re.M))
        if [m.group(1) for m in starts] != ["I", "II", "III", "IV", "V"] or len(ends) != 1 or ends[0].start() <= starts[-1].end():
            raise ValueError("Five-book boundaries not verified")
        body = text[starts[0].start():ends[0].start()].strip()
    else:
        body = text.strip()
        for marker in book["required"]:
            if marker.casefold() not in body.casefold():
                raise ValueError("Missing expected work in collection")
    if len(body) < book["minChars"]:
        raise ValueError("Source unexpectedly short")
    if pattern := book.get("headingPattern"):
        body = re.sub(r"(?m)^[ \t]*(" + pattern + r")[ \t]*$", r"\n\n\1\n\n", body)
        return split_units(body, lambda value: re.fullmatch(pattern, value))
    # Insert paragraph boundaries around textual headings, keeping text itself unchanged.
    if book.get("selection") == "irenaeus-five-books":
        body = re.sub(r"(?m)^[ \t]*(Against Heresies: Book [IV]+)[ \t]*$(?=\n(?:[ \t]*\n)*[ \t]*_{10,})", r"\n\n\1\n\n", body)
    else:
        body = re.sub(r"(?m)^[ \t]*(Against Heresies: Book [IV]+|On the Duties of the Clergy\.|On the Holy Spirit\.|On the Mysteries\.|Concerning the Mysteries\.|Exposition of the Christian Faith\.)[ \t]*$", r"\n\n\1\n\n", body)
    return split_units(body, lambda value: re.fullmatch(r"Against Heresies: Book [IV]+|(?:On the Duties of the Clergy|On the Holy Spirit|On the Mysteries|Concerning the Mysteries|Exposition of the Christian Faith)\.", value))
