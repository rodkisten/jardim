"""Conservative sequence validation across source pages."""
from dataclasses import dataclass

SINGLE_CHAPTER = frozenset({'Abdias', 'Filêmon', '2 João', '3 João', 'Judas'})

# Stable chapter limits for books without edition-dependent chapter divisions.
CHAPTER_LIMITS = {"Gênesis":50,"Êxodo":40,"Levítico":27,"Números":36,"Deuteronômio":34,"Josué":24,"Juízes":21,"Rute":4,"1 Samuel":31,"2 Samuel":24,"1 Reis":22,"2 Reis":25,"1 Crônicas":29,"2 Crônicas":36,"Esdras":10,"Neemias":13,"Salmos":150,"Provérbios":31,"Eclesiastes":12,"Cântico dos Cânticos":8,"Mateus":28,"Marcos":16,"Lucas":24,"João":21,"Atos dos Apóstolos":28,"Romanos":16,"1 Coríntios":16,"2 Coríntios":13,"Gálatas":6,"Efésios":6,"Filipenses":4,"Colossenses":4,"1 Tessalonicenses":5,"2 Tessalonicenses":3,"1 Timóteo":6,"2 Timóteo":4,"Tito":3,"Hebreus":13,"Tiago":5,"1 Pedro":5,"2 Pedro":3,"1 João":5,"Apocalipse":22}
CHAPTER_LIMITS.update({book: 1 for book in SINGLE_CHAPTER})
CHAPTER_LIMITS.update({'Isaías': 66, 'Jeremias': 52, 'Ezequiel': 48, 'Naum': 3, 'Habacuc': 3})

# Initially guard the chapter with a reported indexing defect.
VERSE_LIMITS = {('Isaías', 57): 21}

@dataclass
class Sequence:
    book: str | None = None
    chapter: int = 0
    verse: int = 0
    part: str = ""

    reason: str = ""

    def reject(self, reason):
        self.reason = reason
        return "ambiguous"

    def accept(self, marker):
        self.reason = ""
        kind = marker["kind"]
        if kind == "source_gap":
            # Without source or layout evidence, even the current book is uncertain.
            self.book = None
            self.chapter = self.verse = 0
            self.part = ""
            return self.reject(marker["gap_reason"])
        if kind == "book":
            if marker["book"] == self.book:
                return self.reject("duplicate_book")
            self.book = marker["book"]
            self.chapter = 1 if self.book in SINGLE_CHAPTER else 0
            self.verse = 0
            self.part = ""
            return "candidate"
        if kind == "chapter" and marker.get("psalm_heading"):
            if self.book != "Salmos":
                if number := marker["number"]:
                    if number != 1:
                        return self.reject("psalm_boundary")
                self.book = "Salmos"
                self.chapter = self.verse = 0
                self.part = ""
        if kind == "chapter" and marker.get("combined_psalm_end"):
            # This edition does not identify the split within the combined text.
            # Quarantine it until another explicit canonical heading reopens context.
            if self.book == "Salmos":
                if marker["number"] < self.chapter:
                    return self.reject("backward_chapter")
                self.chapter = self.verse = 0
                self.part = ""
                return self.reject("combined_psalm")
            return self.reject("psalm_boundary")
        if not self.book:
            return self.reject("missing_book")
        number = marker["number"]
        if kind == "chapter":
            if number < 1 or number > CHAPTER_LIMITS.get(self.book, 150):
                return self.reject("chapter_limit")
            if self.book in SINGLE_CHAPTER and number == 1 and self.verse == 0:
                return "candidate"
            if number != self.chapter + 1:
                reason = "chapter_gap" if number > self.chapter else "backward_chapter"
                if marker.get("chapter_anchor") and number > self.chapter and self.book not in SINGLE_CHAPTER:
                    self.chapter = number
                    self.verse = 0
                    self.part = ""
                return self.reject(reason)
            self.chapter = number
            self.verse = 0
            self.part = ""
            return "candidate"
        if kind != "verse" or not self.chapter:
            return self.reject("unresolved_alignment" if kind == "barrier" else "missing_chapter")
        if "fused_chapter" in marker and marker["fused_chapter"] != self.chapter:
            return self.reject("unconfirmed_fused_chapter")
        if number > VERSE_LIMITS.get((self.book, self.chapter), 176):
            return self.reject("verse_limit")
        part = marker.get("part", "")
        if number == self.verse and (self.part, part) in {("a", "b"), ("b", "c")}:
            self.part = part
            return "candidate"
        if number != self.verse + 1 or part in {"b", "c"}:
            reason = "verse_part" if part in {"b", "c"} else ("verse_gap" if number > self.verse else "backward_verse")
            if marker.get("recovery_anchor") and number > self.verse and part not in {"b", "c"}:
                self.verse = number
                self.part = part
            return self.reject(reason)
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
            yield {**marker, "page": ordinal, "status": status, "reason": state.reason,
                   "book": state.book, "chapter": state.chapter}
