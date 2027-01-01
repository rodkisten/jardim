import { Button } from "@rodkisten/girassol/react";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import { EntryList } from "./EntryList";
import { LocalSemanticSearch } from "./LocalSemanticSearch";
import { useLifeViewState } from "./life-view-state";

export function LifeSearchExperience({
  entries,
  contexts,
  onOpen,
  onCapture,
}: {
  entries: LifeEntry[];
  contexts: LifeContext[];
  onOpen: (id: string) => void;
  onCapture: () => void;
}) {
  const [mode, setMode] = useLifeViewState<"semantic" | "lexical">("search:mode", "semantic");
  return (
    <section className="min-w-0 space-y-4">
      <h1 className="font-serif text-3xl tracking-tight">Buscar na história</h1>
      <div className="grid grid-cols-2 gap-2" aria-label="Modo de busca">
        <Button
          className="min-h-11"
          variant={mode === "semantic" ? "default" : "outline"}
          aria-pressed={mode === "semantic"}
          onClick={() => setMode("semantic")}
        >
          Por significado
        </Button>
        <Button
          className="min-h-11"
          variant={mode === "lexical" ? "default" : "outline"}
          aria-pressed={mode === "lexical"}
          onClick={() => setMode("lexical")}
        >
          Por palavras
        </Button>
      </div>
      {mode === "semantic" ? (
        <LocalSemanticSearch entries={entries} contexts={contexts} onOpen={onOpen} />
      ) : (
        <EntryList
          title="Palavras e filtros"
          entries={entries}
          contexts={contexts}
          inbox={false}
          mixed
          onSelect={(entry) => onOpen(entry.id)}
          onCapture={onCapture}
        />
      )}
    </section>
  );
}
