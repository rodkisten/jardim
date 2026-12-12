import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";

const old =
  "Gênesis|Êxodo|Levítico|Números|Deuteronômio|Josué|Juízes|Rute|1 Samuel|2 Samuel|1 Reis|2 Reis|1 Crônicas|2 Crônicas|Esdras|Neemias|Tobias|Judite|Ester|1 Macabeus|2 Macabeus|Jó|Salmos|Provérbios|Eclesiastes|Cântico dos Cânticos|Sabedoria|Eclesiástico|Isaías|Jeremias|Lamentações|Baruc|Ezequiel|Daniel|Oseias|Joel|Amós|Abdias|Jonas|Miqueias|Naum|Habacuc|Sofonias|Ageu|Zacarias|Malaquias".split(
    "|",
  );
const modern =
  "Mateus|Marcos|Lucas|João|Atos dos Apóstolos|Romanos|1 Coríntios|2 Coríntios|Gálatas|Efésios|Filipenses|Colossenses|1 Tessalonicenses|2 Tessalonicenses|1 Timóteo|2 Timóteo|Tito|Filêmon|Hebreus|Tiago|1 Pedro|2 Pedro|1 João|2 João|3 João|Judas|Apocalipse".split(
    "|",
  );
export const canonicalBookOrder = [...old, ...modern];
const normalize = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function BibleBookPicker({
  books,
  book,
  onSelect,
}: {
  books: { book: string }[];
  book?: string;
  onSelect: (book: string) => void;
}) {
  const [testament, setTestament] = useState(
    book && modern.some((b) => normalize(b) === normalize(book)) ? "nt" : "at",
  );
  const order = testament === "at" ? old : modern;
  const known = new Set([...old, ...modern].map(normalize));
  const entries = order.map((label) => ({
    label,
    value: books.find((b) => normalize(b.book) === normalize(label))?.book,
  }));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {(["at", "nt"] as const).map((t) => (
          <Button
            key={t}
            variant="ghost"
            aria-pressed={testament === t}
            className="aria-pressed:bg-background"
            onClick={() => setTestament(t)}
          >
            {t === "at" ? "Antigo" : "Novo"} Testamento
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {entries.map((e) => (
          <Button
            key={e.label}
            variant="ghost"
            disabled={!e.value}
            aria-pressed={book === e.value && !!e.value}
            className="justify-start aria-pressed:bg-muted"
            onClick={() => e.value && onSelect(e.value)}
          >
            {e.label}
          </Button>
        ))}
        {testament === "at" &&
          books
            .filter((b) => !known.has(normalize(b.book)))
            .map((b) => (
              <Button
                key={b.book}
                variant="ghost"
                onClick={() => onSelect(b.book)}
              >
                {b.book}
              </Button>
            ))}
      </div>
    </div>
  );
}
