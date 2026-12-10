"""Conservative sequence validation across source pages."""
from dataclasses import dataclass

SINGLE_CHAPTER = frozenset({'Abdias', 'Filêmon', '2 João', '3 João', 'Judas'})

@dataclass
class Sequence:
    book: str | None = None
    chapter: int = 0
    verse: int = 0
    part: str = ""

    def accept(self, marker):
        kind = marker["kind"]
        if kind == "book":
            if marker["book"] == self.book:
                return "ambiguous"
            self.book = marker["book"]
            self.chapter = 1 if self.book in SINGLE_CHAPTER else 0
            self.verse = 0
            self.part = ""
            return "candidate"
        if kind == "chapter" and marker.get("psalm_heading"):
            if self.book != "Salmos":
                if number := marker["number"]:
                    if number != 1:
                        return "ambiguous"
                self.book = "Salmos"
                self.chapter = self.verse = 0
                self.part = ""
        if not self.book:
            return "ambiguous"
        number = marker["number"]
        if kind == "chapter":
            if self.book in SINGLE_CHAPTER and number == 1 and self.verse == 0:
                return "candidate"
            if number != self.chapter + 1:
                if marker.get("chapter_anchor") and number > self.chapter and self.book not in SINGLE_CHAPTER:
                    self.chapter = number
                    self.verse = 0
                    self.part = ""
                return "ambiguous"
            self.chapter = number
            self.verse = 0
            self.part = ""
            return "candidate"
        if kind != "verse" or not self.chapter:
            return "ambiguous"
        part = marker.get("part", "")
        if number == self.verse and self.part == "a" and part == "b":
            self.part = part
            return "candidate"
        if number != self.verse + 1 or part == "b":
            if marker.get("recovery_anchor") and number > self.verse and part != "b":
                self.verse = number
                self.part = part
            return "ambiguous"
        self.verse = number
        self.part = part
        return "candidate"

def validate_pages(pages):
    """Preserve state across pages; emit ambiguous markers for review."""
    state = Sequence()
    previous = 0
    for ordinal, markers in pages:
        if ordinal <= previous:
            raise ValueError("Pages must be in source order")
        previous = ordinal
        for marker in markers:
            status = state.accept(marker)
            yield {**marker, "page": ordinal, "status": status,
                   "book": state.book, "chapter": state.chapter}
