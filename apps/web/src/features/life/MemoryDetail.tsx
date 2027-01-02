import { useMemo } from "react";
import { Button } from "@rodkisten/girassol/react";
import { ArrowLeft, Pencil, CalendarDays } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import ReactMarkdown from "react-markdown";
import { useLiveQuery } from "dexie-react-hooks";
import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { memorySyncStatus } from "./life-status";
import { MemoryPersistencePanel } from "./MemoryPersistencePanel";
import { memoryDate } from "./life-timeline";
import { ContextLabels } from "./ContextLabels";
import { MemoryAlbum } from "./MemoryAlbum";
import { MemoryCover } from "./MemoryCover";
import { RelatedMemories } from "./RelatedMemories";
import { MemoryIntelligence } from "./MemoryIntelligence";
import { SemanticConnections } from "./SemanticConnections";
import { mediaMarkerId, mediaMarkerPlacement } from "../../utils/markdown-media";

function narrativeText(value: string) {
  return value.split("\n").map((line) =>
    mediaMarkerId(line) ? mediaMarkerPlacement(line).caption ?? "" : line,
  ).join("\n").trim();
}

export function MemoryDetail({ entry, entries, contexts, onBack, backLabel = "Voltar", onEdit, onContext, onMemory, onInvestigate, onSemanticSearch, autoOpenCapture = false }: {
  entry: LifeEntry; entries: LifeEntry[]; contexts: LifeContext[];
  onBack: () => void; backLabel?: string; onEdit: () => void; onMemory: (id: string) => void; autoOpenCapture?: boolean;
  onInvestigate: (candidateId?: string) => void;
  onSemanticSearch: () => void;
  onContext: (context: LifeContext) => void;
}) {
  const status = useLiveQuery(() => memorySyncStatus(entry).catch(() => "Estado de sincronização indisponível"), [entry]);
  const narrative = narrativeText(entry.narrative);
  const distinct = Boolean(narrative && narrative !== entry.original.trim());
  const reduced = useReducedMotion();
  const coverIds = useMemo(() => [entry.id], [entry.id]);
  const album = <MemoryAlbum key={entry.id} entryId={entry.id} autoOpenCapture={autoOpenCapture} />;
  return (
    <motion.article initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.2 }} className="min-w-0 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" className="min-h-11 -ml-2" onClick={onBack}><ArrowLeft className="size-4" /> {backLabel}</Button>
        <Button variant="outline" className="min-h-11" onClick={onEdit}><Pencil className="size-4" /> {entry.kind === "seed" ? "Organizar" : "Editar"}</Button>
      </div>
      <header className="space-y-2 border-b border-border/60 pb-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays aria-hidden="true" className="size-4" />{memoryDate(entry.temporal)}</p>
        <h1 className="break-words font-serif text-3xl leading-tight tracking-tight sm:text-4xl">{entry.title || (entry.kind === "seed" ? "Semente" : "Lembrança")}</h1>
        <ContextLabels ids={entry.contextIds ?? []} onSelect={onContext} />
      </header>
      <MemoryPersistencePanel key={entry.id} entryId={entry.id} />
      {autoOpenCapture ? album : <MemoryCover entryIds={coverIds} />}
      {distinct ? <section className="space-y-5">
        {/* Private reading is deliberately inert: no remote images, clickable links, HTML or enriched previews. */}
        <div className="prose prose-invert max-w-none break-words font-serif text-lg leading-relaxed text-foreground prose-headings:text-foreground prose-strong:text-foreground">
          <ReactMarkdown skipHtml urlTransform={() => ""} components={{
            a: ({ children }) => <span className="underline decoration-muted-foreground">{children}</span>,
            img: ({ alt }) => <span>{alt ? "[Imagem: " + alt + "]" : "[Imagem]"}</span>,
          }}>{narrative}</ReactMarkdown>
        </div>
        <details className="rounded-2xl border border-border/70 bg-card p-4">
          <summary className="cursor-pointer text-sm font-medium">Recordação original</summary>
          <p className="mt-3 whitespace-pre-wrap break-words font-serif text-lg leading-relaxed">{entry.original}</p>
        </details>
      </section> : <p className="whitespace-pre-wrap break-words text-base leading-relaxed">{entry.original}</p>}
      {!autoOpenCapture && album}
      <RelatedMemories key={entry.id} entry={entry} entries={entries} contexts={contexts} onOpen={onMemory} onEdit={onEdit} onInvestigate={onInvestigate} />
      <SemanticConnections
        title="Conexões por significado"
        description="Compare esta lembrança com outras usando o índice local, sem carregar o modelo novamente."
        entries={entries}
        contexts={contexts}
        anchorIds={[entry.id]}
        onOpen={onMemory}
        onContext={onContext}
        onCompare={onInvestigate}
        onSearch={onSemanticSearch}
      />
      <MemoryIntelligence entry={entry} entries={entries} contexts={contexts} onOpen={onMemory} onCompare={onInvestigate} />
      <p role="status" className="text-xs text-muted-foreground">{status ?? "Consultando sincronização…"}</p>
    </motion.article>
  );
}
