export function bookSlug(book: string): string {
  return book
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

export function parseVerseRange(value: string): [number, number] | undefined {
  if (!/^\d{1,3}(-\d{1,3})?$/.test(value)) return;
  const [start, end = start] = value.split("-").map(Number);
  if (start > 0 && end >= start) return [start, end];
}

const books: Record<string, string> = Object.fromEntries(
  "Gn:genesis|Ex:exodo|Lv:levitico|Nm:numeros|Dt:deuteronomio|Js:josue|Jz:juizes|Rt:rute|1Sm:1-samuel|2Sm:2-samuel|1Rs:1-reis|2Rs:2-reis|1Cr:1-cronicas|2Cr:2-cronicas|Esd:esdras|Ne:neemias|Tb:tobias|Jt:judite|Est:ester|1Mc:1-macabeus|2Mc:2-macabeus|Jó:jo|Sl:salmos|Pr:proverbios|Ecl:eclesiastes|Ct:cantico-dos-canticos|Sb:sabedoria|Eclo:eclesiastico|Is:isaias|Jr:jeremias|Lm:lamentacoes|Br:baruc|Ez:ezequiel|Dn:daniel|Os:oseias|Jl:joel|Am:amos|Ab:abdias|Jn:jonas|Mq:miqueias|Na:naum|Hab:habacuc|Sf:sofonias|Ag:ageu|Zc:zacarias|Ml:malaquias|Mt:mateus|Mc:marcos|Lc:lucas|Jo:joao|At:atos-dos-apostolos|Rm:romanos|1Cor:1-corintios|2Cor:2-corintios|Gl:galatas|Ef:efesios|Fl:filipenses|Cl:colossenses|1Ts:1-tessalonicenses|2Ts:2-tessalonicenses|1Tm:1-timoteo|2Tm:2-timoteo|Tt:tito|Fm:filemon|Hb:hebreus|Tg:tiago|1Pd:1-pedro|2Pd:2-pedro|1Jo:1-joao|2Jo:2-joao|3Jo:3-joao|Jd:judas|Ap:apocalipse"
    .split("|")
    .map((pair) => pair.normalize("NFC").split(":")),
);
export function resolveBibleReference(
  input: string,
  available: string[],
): { book: string; chapter: number; verses?: string } | undefined {
  const match =
    /^(.+?)\s*(\d{1,3})(?:\s*[:,]\s*(\d{1,3}(?:\s*[-–]\s*\d{1,3})?))?$/.exec(
      input.trim(),
    );
  if (!match) return;
  const inputBook = match[1].trim().normalize("NFC").toLocaleLowerCase("pt-BR");
  const name = bookSlug(inputBook);
  const alias =
    Object.entries(books).find(
      ([key]) => key.toLocaleLowerCase("pt-BR") === inputBook,
    )?.[1] ??
    Object.entries(books).find(
      ([key]) => bookSlug(key).replace(/-/g, "") === name.replace(/-/g, ""),
    )?.[1];
  const book =
    inputBook === "jo"
      ? available.find((value) => bookSlug(value) === "joao")
      : (available.find((value) => bookSlug(value) === name) ??
        available.find((value) => bookSlug(value) === alias));
  const chapter = Number(match[2]);
  const verses = match[3]?.replace(/\s/g, "").replace("–", "-");
  if (
    !book ||
    chapter < 1 ||
    chapter > 150 ||
    (verses && !parseVerseRange(verses))
  )
    return;
  return { book, chapter, verses };
}
