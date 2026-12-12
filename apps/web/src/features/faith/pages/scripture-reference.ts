// Canonical Scriptorium slugs and Portuguese aliases.
const entries =
  "Gn:genesis|Ex:exodo|Lv:levitico|Nm:numeros|Dt:deuteronomio|Js:josue|Jz:juizes|Rt:rute|1Sm:1-samuel|2Sm:2-samuel|1Rs:1-reis|2Rs:2-reis|1Cr:1-cronicas|2Cr:2-cronicas|Esd:esdras|Ne:neemias|Tb:tobias|Jt:judite|Est:ester|1Mc:1-macabeus|2Mc:2-macabeus|Jó:jo|Sl:salmos|Pr:proverbios|Ecl:eclesiastes|Ct:cantico-dos-canticos|Sb:sabedoria|Eclo:eclesiastico|Is:isaias|Jr:jeremias|Lm:lamentacoes|Br:baruc|Ez:ezequiel|Dn:daniel|Os:oseias|Jl:joel|Am:amos|Ab:abdias|Jn:jonas|Mq:miqueias|Na:naum|Hab:habacuc|Sf:sofonias|Ag:ageu|Zc:zacarias|Ml:malaquias|Mt:mateus|Mc:marcos|Lc:lucas|Jo:joao|At:atos|Rm:romanos|1Cor:1-corintios|2Cor:2-corintios|Gl:galatas|Ef:efesios|Fl:filipenses|Cl:colossenses|1Ts:1-tessalonicenses|2Ts:2-tessalonicenses|1Tm:1-timoteo|2Tm:2-timoteo|Tt:tito|Fm:filemon|Hb:hebreus|Tg:tiago|1Pd:1-pedro|2Pd:2-pedro|1Jo:1-joao|2Jo:2-joao|3Jo:3-joao|Jd:judas|Ap:apocalipse"
    .normalize("NFC")
    .split("|");

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\s.-]/g, "");
}

const aliases = new Map<string, string>();
for (const entry of entries) {
  const [alias, slug] = entry.split(":");
  if (alias && slug) {
    aliases.set(normalize(alias), slug);
    aliases.set(normalize(slug), slug);
  }
}
// Jó and João differ only by accent in their shortest forms.
aliases.set("jo", "joao");

export type ScriptureReference = {
  book: string;
  chapter: number;
  verses?: string;
};

export function parseScriptureReference(
  label: string,
): ScriptureReference | undefined {
  const match =
    /^([1-3]?\s*[\p{L}]+(?:[\s.-]+[\p{L}]+)*)\s*(\d{1,3})(?:\s*[:,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/u.exec(
      label.normalize("NFC").trim(),
    );
  if (!match) return;
  const [, name, chapterText, startText, endText] = match;
  const book =
    name === "Jó" || name === "jó" ? "jo" : aliases.get(normalize(name ?? ""));
  const chapter = Number(chapterText);
  if (!book || chapter < 1) return;
  // Scriptorium indexes the primary heading of the Jerusalem edition.
  // Never translate alternative numbering implicitly.
  if (book === "salmos" && chapter > 150) return;
  if (!startText) return { book, chapter };
  const start = Number(startText);
  const end = Number(endText ?? startText);
  if (start < 1 || end < start) return;
  return {
    book,
    chapter,
    verses: end === start ? String(start) : start + "-" + end,
  };
}
