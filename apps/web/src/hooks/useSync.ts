import { isPreview } from "../utils/preview";
import { useEffect, useState, useCallback } from "react";
import { liveQuery } from "dexie";
import { synchronizeDiary } from "@rodkisten/jardim-local-db/revisions";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { RetryBackoff } from "@rodkisten/jardim-local-db/retry";
import { db } from "../utils/db";
export function syncFailureMessage(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : "";
  if (name === "QuotaExceededError") return "Armazenamento local sem espaço disponível.";
  if (["UnknownError", "DatabaseClosedError", "InvalidStateError", "OpenFailedError"].includes(name) || /indexeddb|database file on disk/i.test(message))
    return "Não foi possível acessar o armazenamento local. Tente novamente sem apagar os dados.";
  return "Não foi possível sincronizar. Tente novamente.";
}

export function useSync() {
  const [status, setStatus] = useState("Preparando sincronização…"),
    [pending, setPending] = useState(0),
    [conflicts, setConflicts] = useState(0),
    [busy, setBusy] = useState(false);
  const [queues, setQueues] = useState({
    outbox: 0,
    mutations: 0,
    attachments: 0,
    capsules: 0,
  });
  const [request, setRequest] = useState<((manual?: boolean) => void) | null>(
    null,
  );
  useEffect(() => {
    if (isPreview) {
      setStatus("Preview · armazenamento local");
      return;
    }
    let disposed = false,
      running = false,
      queued = false,
      manualQueued = false;
    const retry = new RetryBackoff();
    const count = async () => {
      const [outbox, mutations, attachments, capsules, conflicts] =
        await Promise.all([
          db.outbox.count(),
          db.mutations.count(),
          db.attachments.where("uploaded").equals(0).count(),
          db.capsules.where("uploaded").equals(0).count(),
          db.conflicts.count(),
        ]);
      return {
        pending: outbox + mutations + attachments + capsules,
        conflicts,
        queues: { outbox, mutations, attachments, capsules },
      };
    };
    async function sync(manual = false) {
      if (disposed) return;
      if (running) {
        queued = true;
        manualQueued ||= manual;
        return;
      }
      if (!navigator.onLine) {
        setStatus("Offline · memórias neste dispositivo");
        return;
      }
      if (!manual && !retry.ready()) return;
      running = true;
      setBusy(true);
      setStatus("Sincronizando…");
      try {
        await synchronizeDiary(db, fetchProtocol);
        retry.success();
        const result = await count();
        if (!disposed) {
          setPending(result.pending);
          setQueues(result.queues);
          setConflicts(result.conflicts);
          setStatus(
            result.conflicts
              ? "Conflitos para revisar"
              : result.pending
                ? "Alterações aguardando envio"
                : "Tudo sincronizado",
          );
        }
      } catch (error) {
        retry.fail();
        if (!disposed)
          setStatus(
            syncFailureMessage(error),
          );
      } finally {
        running = false;
        if (!disposed) {
          setBusy(false);
          if (queued) {
            const next = manualQueued;
            queued = false;
            manualQueued = false;
            queueMicrotask(() => void sync(next));
          }
        }
      }
    }
    setRequest(() => sync);
    let previous = -1;
    const sub = liveQuery(count).subscribe({
      next: (result) => {
        if (disposed) return;
        setPending(result.pending);
        setQueues(result.queues);
        setConflicts(result.conflicts);
        if (result.pending > 0 && result.pending !== previous) void sync();
        previous = result.pending;
      },
      error: () => {
        if (!disposed) setStatus("Não foi possível ler a fila local.");
      },
    });
    const online = () => void sync(true),
      offline = () => setStatus("Offline · memórias neste dispositivo"),
      visible = () => {
        if (document.visibilityState === "visible") void sync();
      };
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", visible);
    const timer = window.setInterval(() => void sync(), 30000);
    void sync();
    return () => {
      disposed = true;
      sub.unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  const syncNow = useCallback(() => request?.(true), [request]);
  return { status, pending, conflicts, busy, syncNow, queues };
}
