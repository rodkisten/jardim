import { useState } from "react";
import { LectioBiblePreview } from "./LectioBiblePreview";
import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";

const books: Record<string, string> = Object.fromEntries(
  "Gn:genesis|Ex:exodo|Lv:levitico|Nm:numeros|Dt:deuteronomio|Js:josue|Jz:juizes|Rt:rute|1Sm:1-samuel|2Sm:2-samuel|1Rs:1-reis|2Rs:2-reis|1Cr:1-cronicas|2Cr:2-cronicas|Esd:esdras|Ne:neemias|Tb:tobias|Jt:judite|Est:ester|1Mc:1-macabeus|2Mc:2-macabeus|Jó:jo|Sl:salmos|Pr:proverbios|Ecl:eclesiastes|Ct:cantico-dos-canticos|Sb:sabedoria|Eclo:eclesiastico|Is:isaias|Jr:jeremias|Lm:lamentacoes|Br:baruc|Ez:ezequiel|Dn:daniel|Os:oseias|Jl:joel|Am:amos|Ab:abdias|Jn:jonas|Mq:miqueias|Na:naum|Hab:habacuc|Sf:sofonias|Ag:ageu|Zc:zacarias|Ml:malaquias|Mt:mateus|Mc:marcos|Lc:lucas|Jo:joao|At:atos|Rm:romanos|1Cor:1-corintios|2Cor:2-corintios|Gl:galatas|Ef:efesios|Fl:filipenses|Cl:colossenses|1Ts:1-tessalonicenses|2Ts:2-tessalonicenses|1Tm:1-timoteo|2Tm:2-timoteo|Tt:tito|Fm:filemon|Hb:hebreus|Tg:tiago|1Pd:1-pedro|2Pd:2-pedro|1Jo:1-joao|2Jo:2-joao|3Jo:3-joao|Jd:judas|Ap:apocalipse"
    .split("|")
    .map((pair) => pair.normalize("NFC").split(":")),
);
export function lectioBiblePaths(label: string): string[] {
  const match =
    /(?:^|[\s(])([1-3]?\s*[\p{L}]+)\s*(\d{1,3})\s*(?:\((\d{1,3})\))?\s*[, :]\s*([\d ab.,–-]+)$/u.exec(
      label.normalize("NFC").trim().replace(/\)$/, ""),
    );
  if (!match) return [];
  const book = books[match[1].replace(/\s/g, "")];
  if (!book || book === "salmos") return [];
  const base = "/fe/biblia/" + book + "/" + Number(match[2]);
  const pieces = match[4].trim().split(/[.,]/);
  const ranges = pieces.map((piece) =>
    /^(\d{1,3})([ab])?(?:\s*[-–]\s*(\d{1,3})([ab])?)?$/.exec(piece.trim()),
  );
  if (
    ranges.some(
      (r) => !r || Number(r[1]) < 1 || (r[3] && Number(r[3]) < Number(r[1])),
    )
  )
    return [base];
  return [
    ...new Set(
      ranges.map((r) =>
        r![2] || r![4] ? base : base + "/" + r![1] + (r![3] ? "-" + r![3] : ""),
      ),
    ),
  ];
}
export function LectioBibleLink({ label }: { label: string }) {
  const paths = lectioBiblePaths(label);
  const [expanded, setExpanded] = useState(false);
  const exact = paths.filter((path) => path.split("/").length === 6);
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        {(paths.length ? paths : ["/fe/biblia"]).map((path) => (
          <Link
            key={path}
            to={path}
            className="inline-flex items-center gap-2 rounded-md border border-border px-2 py-1 text-sm"
          >
            <BookOpen className="size-4" />
            {path.split("/").length === 6
              ? "Versículos " + path.split("/").at(-1)
              : paths.length
                ? "Conferir capítulo"
                : "Consultar Bíblia"}
          </Link>
        ))}
      </div>
      {exact.length > 0 && (
        <button
          type="button"
          className="text-sm underline"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Fechar comparação" : "Ler na Bíblia de Jerusalém"}
        </button>
      )}
      {expanded &&
        exact.map((path) => <LectioBiblePreview key={path} path={path} />)}
    </div>
  );
}
