import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { ScanText, Copy, RefreshCw, Cloud, Smartphone } from "lucide-react";
import { imageOcrIndex, type OcrJob } from "../utils/image-ocr-index";

import { retryCloudOcr } from '../utils/image-ocr-cloud-retry';

export function ImageOcrPanel({ id }: { id: string }) {
  const [job, setJob] = useState<OcrJob>();
  const [expanded, setExpanded] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    setJob(undefined);
    setFeedback("");
    const subscription = liveQuery(() => imageOcrIndex.jobs.get(id)).subscribe({
      next: setJob,
      error: (error) => setFeedback(String(error)),
    });
    return () => subscription.unsubscribe();
  }, [id]);

  const busy = requesting || Boolean(
    job?.state === "pending" && job.lease && job.nextAt > Date.now(),
  );

  async function extract() {
    if (busy) return;
    setExpanded(true);
    setFeedback("");
    setRequesting(true);
    try {
      const remote = await retryCloudOcr(id);
      await imageOcrIndex.transaction("rw", imageOcrIndex.jobs, async () => {
        const current = await imageOcrIndex.jobs.get(id);
        if (current?.lease && current.nextAt > Date.now()) return;
        await imageOcrIndex.jobs.put({
          id,
          state: "pending",
          attempts: 0,
          nextAt: remote ? Date.now() + 60000 : -Date.now(),
          origin: remote ? 'cloud' : 'local',
        });
      });
      setFeedback(remote ? 'Reprocessamento solicitado ao Orb.' : 'Reconhecimento local solicitado.');
      window.dispatchEvent(new Event("jardim:ocr:wake"));
    } catch (error) {
      setFeedback(String(error));
    } finally {
      setRequesting(false);
    }
  }

  const status = busy
    ? "Reconhecendo texto…"
    : job?.state === "complete"
      ? job.text
        ? "Texto indexado"
        : "Nenhum texto encontrado"
      : job?.state === "failed"
        ? "Falha no reconhecimento"
        : job?.state === "unsupported"
          ? "Formato não suportado"
          : job?.state === "pending"
            ? "Na fila de OCR"
            : "Extrair texto";

  return (
    <section className="rounded-lg border border-border/60 bg-muted/20 text-xs">
      <div className="flex items-center gap-2 px-3 py-2">
        <ScanText className="size-4 shrink-0 text-muted-foreground" />
        <button
          type="button"
          className="min-w-0 flex-1 text-left text-muted-foreground"
          aria-expanded={expanded}
          onClick={() => (job ? setExpanded(!expanded) : void extract())}
        >
          {status}
        </button>
        <button
          type="button"
          disabled={busy}
          aria-label="Extrair texto novamente"
          className="rounded-md p-2 hover:bg-muted disabled:opacity-40"
          onClick={() => void extract()}
        >
          <RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} />
        </button>
      </div>
      {expanded && (
        <div className="space-y-2 border-t border-border/60 p-3">
          <p className="flex items-center gap-1.5 text-muted-foreground">
            {job?.origin === 'cloud' ? <Cloud className="size-3" /> : <Smartphone className="size-3" />}
            {job?.origin === 'cloud' ? 'Orb Intelligence · Nuvem' : 'OCR local'}
            {job?.engine ? ` · ${job.engine}` : ''} · Português e inglês
          </p>
          {job?.error && (
            <p role="alert" className="text-destructive">
              {job.error}
            </p>
          )}
          {job?.text && (
            <>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-sans text-foreground select-text">
                {job.text}
              </pre>
              <button
                type="button"
                className="flex items-center gap-2 rounded-md bg-muted px-3 py-2"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(job.text ?? "");
                    setFeedback("Texto copiado.");
                  } catch (error) {
                    setFeedback(String(error));
                  }
                }}
              >
                <Copy className="size-3" />
                Copiar texto
              </button>
            </>
          )}
          {feedback && <p role="status">{feedback}</p>}
        </div>
      )}
    </section>
  );
}
