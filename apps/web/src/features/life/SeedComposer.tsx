import { useState } from "react";
import { ContextDate } from "./ContextDate";
import { temporalSchema, type LifeTemporal } from "./temporal";
import { localCalendarDate } from "./life-retrospective";
import { memoryDate } from "./life-timeline";
import { Button } from "@rodkisten/girassol/react";
import { ArrowLeft, ImagePlus, Mic, PenLine } from "lucide-react";

export function SeedComposer({ busy, onSave, onClose, contextName }: {
  busy: boolean;
  contextName?: string;
  onSave: (original: string, withMedia: boolean, temporal: LifeTemporal) => Promise<void>;
  onClose: () => void;
}) {
  const [original, setOriginal] = useState("");
  const [temporal, setTemporal] = useState<LifeTemporal>({ precision: "unknown", value: "", end: "", approximate: false });
  const validDate = temporalSchema.safeParse(temporal).success;
  function close() {
    if (!original.trim() || window.confirm("Descartar o texto ainda não guardado?")) onClose();
  }
  return (
    <form className="space-y-5" onSubmit={(event) => {
      event.preventDefault();
      if (original.trim() && !busy && validDate) void onSave(original.trim(), false, temporal);
    }}>
      <Button type="button" variant="ghost" className="min-h-11 -ml-2" onClick={close} disabled={busy}>
        <ArrowLeft className="size-4" /> Voltar
      </Button>
      <header className="space-y-2">
        <h1 className="font-serif text-3xl tracking-tight">O que você lembra?</h1>
        {contextName && <p className="break-words text-sm text-primary">Vinculada a {contextName}</p>}
        <p className="text-sm leading-relaxed text-muted-foreground">Escreva como vier à memória. Não precisa saber a data agora.</p>
        <p className="text-xs text-muted-foreground">Alpha local: use dados fictícios até a proteção ser validada.</p>
      </header>
      <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-4">
        <label className="flex items-center gap-2 text-sm font-medium" htmlFor="life-capture-text"><PenLine aria-hidden="true" className="size-4 text-primary" /> Sua lembrança</label>
        <textarea id="life-capture-text" className="min-h-36 w-full resize-y bg-transparent text-base leading-relaxed outline-none placeholder:text-muted-foreground"
          value={original} maxLength={20000} disabled={busy} onChange={(event) => setOriginal(event.target.value)}
          placeholder="Lembro de uma viagem, uma conversa, um dia especial…" />
        <p className="text-right text-xs tabular-nums text-muted-foreground">{original.length.toLocaleString("pt-BR")} / 20.000</p>
      </div>
      <details className="rounded-xl border border-border/70 bg-card p-3"><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Quando aconteceu? · {memoryDate(temporal)}</summary>
        <div className="mb-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => setTemporal({ precision: "day", value: localCalendarDate(), end: "", approximate: false })}>Hoje</Button>
          <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => setTemporal({ precision: "unknown", value: "", end: "", approximate: false })}>Não lembro</Button>
        </div>
        <fieldset disabled={busy}><ContextDate value={temporal} onChange={setTemporal} /></fieldset>
      </details>
      {!validDate && <p role="alert" className="text-sm text-muted-foreground">Revise a data ou escolha “Não lembro a data”.</p>}
      <Button type="submit" className="min-h-12 w-full rounded-xl" disabled={busy || !original.trim() || !validDate}>{busy ? "Guardando…" : "Guardar lembrança"}</Button>
      <button type="button" disabled={busy || !validDate} onClick={() => void onSave(original.trim() || "Lembrança multimídia", true, temporal)}
        className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-primary"><Mic className="size-5" /></span>
        <span className="min-w-0 flex-1"><span className="block font-medium">Gravar voz ou adicionar mídia</span><span className="block text-xs text-muted-foreground">Guarda uma semente primeiro, mesmo sem texto.</span></span>
        <ImagePlus aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </button>
    </form>
  );
}
