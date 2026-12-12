"""Detect candidate markers without rewriting source text.

Markers are not canonical references until sequence validation succeeds.
Offsets use UTF-16 code units for compatibility with browser selections.
"""
import re
import unicodedata

BOOKS = """Gênesis|Êxodo|Levítico|Números|Deuteronômio|Josué|Juízes|Rute|1 Samuel|2 Samuel|1 Reis|2 Reis|1 Crônicas|2 Crônicas|Esdras|Neemias|Tobias|Judite|Ester|1 Macabeus|2 Macabeus|Jó|Salmos|Provérbios|Eclesiastes|Cântico dos Cânticos|Sabedoria|Eclesiástico|Isaías|Jeremias|Lamentações|Baruc|Ezequiel|Daniel|Oseias|Joel|Amós|Abdias|Jonas|Miqueias|Naum|Habacuc|Sofonias|Ageu|Zacarias|Malaquias|Mateus|Marcos|Lucas|João|Atos dos Apóstolos|Romanos|1 Coríntios|2 Coríntios|Gálatas|Efésios|Filipenses|Colossenses|1 Tessalonicenses|2 Tessalonicenses|1 Timóteo|2 Timóteo|Tito|Filêmon|Hebreus|Tiago|1 Pedro|2 Pedro|1 João|2 João|3 João|Judas|Apocalipse""".split("|")

def normalize(value):
    return "".join(c for c in unicodedata.normalize("NFD", value.casefold())
                   if not unicodedata.combining(c))

BOOK_LOOKUP = {normalize(book): book for book in BOOKS}
# Edition-specific heading aliases, normalized before matching.
for number, word in [(1, "primeiro"), (2, "segundo"), (3, "terceiro")]:
    for name in ["Samuel", "Reis", "Crônicas", "Macabeus"]:
        canonical = f"{number} {name}"
        if canonical in BOOKS:
            BOOK_LOOKUP[normalize(f"{word} {name}")] = canonical
for name in ["Romanos", "Gálatas", "Efésios", "Filipenses", "Colossenses", "Hebreus"]:
    BOOK_LOOKUP[normalize(f"Epístola aos {name}")] = name
for number, word in [(1, "primeira"), (2, "segunda"), (3, "terceira")]:
    for name in ["João", "Pedro", "Coríntios", "Tessalonicenses", "Timóteo"]:
        canonical = f"{number} {name}"
        if canonical in BOOKS:
            for prefix in ["epístola de são", "epístola aos", "epístola a"]:
                BOOK_LOOKUP[normalize(f"{word} {prefix} {name}")] = canonical
for name in ["Mateus", "Marcos", "Lucas", "João"]:
    for prefix in ["evangelho segundo", "evangelho segundo são", "evangelho de são"]:
        BOOK_LOOKUP[normalize(f"{prefix} {name}")] = name
for name in ["Tito", "Filêmon", "Tiago", "Judas"]:
    for prefix in ["epístola a", "epístola de", "epístola de são", "carta a", "carta de"]:
        BOOK_LOOKUP[normalize(f"{prefix} {name}")] = name
for name in ["Esdras", "Naum"]:
    for prefix in ["livro de", "profecia de", "profeta"]:
        BOOK_LOOKUP[normalize(f"{prefix} {name}")] = name
CHAPTER = re.compile(r"(?m)^([1-9][0-9]{0,2})[ \t]+(?:1(?=[^\W\d_])|[^\n]{1,160}?—[ \t]*1(?=[^\W\d_]))")
VERSE = re.compile(r"(?<!\d)([1-9][0-9]{0,2})([abc])?(?=[^\W\d_]|[ \t]*\n[ \t]+[^\W\d_]|[ \t]+[^\W\d_])")

def utf16_offset(text, offset):
    return len(text[:offset].encode("utf-16-le")) // 2

def candidates(text):
    """Return source offsets and marker types, never inferred verse text."""
    result = []
    for line in re.finditer(r"(?m)^([^\n]+)$", text):
        value = line.group(1).strip()
        book = BOOK_LOOKUP.get(normalize(value))
        if book and value == value.upper():
            result.append({"kind": "book", "book": book,
                           "offset": utf16_offset(text, line.start())})
    # The edition has canonical ranges and alternative ranges/suffixes, sometimes
    # wrapped across lines. Keep the first (canonical) numbering separate.
    psalm = r"(?mi)^[ \t]*SALMO[ \t\r\n]+([1-9][0-9]{0,2})(?:[ \t]*[-–][ \t]*([1-9][0-9]{0,2}))?(?:[ \t\r\n]*\(([1-9][0-9]{0,2})(?:[ \t]*[-–][ \t\r\n]*([1-9][0-9]{0,2})|[ \t]+([AB]))?\))?[ \t]*(?=$|[—–:][ \t]*[^\n]+$)"
    psalm_ranges = []
    for match in re.finditer(psalm, text):
        number = int(match.group(1))
        end = int(match.group(2)) if match.group(2) else None
        if number <= 150 and (end is None or number < end <= 150):
            marker = {"kind": "chapter", "number": number, "offset": utf16_offset(text, match.start()),
                      "psalm_heading": True, "chapter_anchor": True,
                      "alternate_number": int(match.group(3)) if match.group(3) else None}
            if end is not None:
                marker["combined_psalm_end"] = end
            if match.group(4):
                marker["alternate_end"] = int(match.group(4))
            if match.group(5):
                marker["alternate_suffix"] = match.group(5).upper()
            result.append(marker)
            psalm_ranges.append(match.span())
    for match in re.finditer(r'(?m)"[ \t]+(ESDRAS)[ \t]*$', text):
        result.append({"kind": "book", "book": "Esdras", "offset": utf16_offset(text, match.start(1))})
    special = set()
    for match in re.finditer(r'(?m)^1(?=O retorno dos sionistas\s*—\s*1)', text):
        special.add(match.start())
        result.append({"kind": "chapter", "number": 1, "offset": utf16_offset(text, match.start()), "chapter_anchor": True})
    for match in re.finditer(r'(?m)^NAUM[ \t]*\n(?=1\s*\n\s*Oráculo sobre Nínive)', text):
        result.append({"kind": "chapter", "number": 1, "offset": utf16_offset(text, match.end()), "chapter_anchor": True})
    chapters = list(CHAPTER.finditer(text))
    excluded = special | {m.start(1) for m in chapters}
    for match in chapters:
        result.append({"kind": "chapter", "number": int(match.group(1)),
                       "offset": utf16_offset(text, match.start(1))})
    # A chapter and superscript verse one can be flattened into one token.
    # Keep both interpretations in a single source slot; layout alignment decides.
    fused = {m.start(): int(m.group(1)) for m in re.finditer(r"(?m)^([1-9][0-9]?)1(?=[^\W\d_])", text)}
    for match in VERSE.finditer(text):
        if match.start() in excluded or any(start <= match.start() < end for start, end in psalm_ranges):
            continue
        marker = {"kind": "verse", "number": int(match.group(1)),
                  "part": match.group(2) or "",
                  "offset": utf16_offset(text, match.start())}
        if match.start() in fused:
            marker["fused_chapter_candidate"] = fused[match.start()]
        result.append(marker)
    return sorted(result, key=lambda item: item["offset"])
