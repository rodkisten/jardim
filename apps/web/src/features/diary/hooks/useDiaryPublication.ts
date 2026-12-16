import { useState, type MutableRefObject, type FormEvent } from "react";
import { exportComposerRecovery } from "../../../utils/composer-recovery";
import {
  saveComposer,
  loadComposer,
  clearComposer,
  type ComposerSnapshot,
} from "../../../utils/composer-store";
import { db } from "../../../utils/db";
import { DRAFT_KEY } from "../../../utils/draft";
import {
  setUpdateBlocker,
  hasMarkdownBlockers,
} from "../../../utils/update-guard";
import { captureError, type PublicationStage } from "../../../app/observability/client";
import { prepareMemoryInput } from "../lib/prepare-memory-input";

type PublicationOptions = {
  busy: boolean;
  setBusy: (value: boolean) => void;
  setError: (value: string) => void;
  current: MutableRefObject<ComposerSnapshot | null>;
  revision: MutableRefObject<string | undefined>;
  conflicted: MutableRefObject<boolean>;
  dirty: MutableRefObject<boolean>;
  publishing: MutableRefObject<boolean>;
  compressionLock: MutableRefObject<boolean>;
  pendingImports: MutableRefObject<number>;
  cancelCloud: () => void;
  flushDraft: () => Promise<unknown>;
  onPublished: () => Promise<unknown>;
};

export function useDiaryPublication({
  busy,
  setBusy,
  setError,
  current,
  revision,
  conflicted,
  dirty,
  publishing,
  compressionLock,
  pendingImports,
  cancelCloud,
  flushDraft,
  onPublished,
}: PublicationOptions) {
  const [exporting, setExporting] = useState(false);
  async function exportRecovery() {
    const value = current.current;
    if (!value || exporting) return;
    setExporting(true);
    try {
      const blob = await exportComposerRecovery(value);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "jardim-rascunho-" + Date.now() + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (cause) {
      setError("Não foi possível exportar: " + String(cause));
    } finally {
      setExporting(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (conflicted.current) {
      setError("Exporte o rascunho conflitante antes de continuar.");
      return;
    }
    if (hasMarkdownBlockers()) {
      setError("Corrija o Markdown antes de publicar.");
      return;
    }
    if (
      publishing.current ||
      busy ||
      compressionLock.current ||
      pendingImports.current ||
      !current.current
    )
      return;
    publishing.current = true;
    cancelCloud();
    setBusy(true);
    setUpdateBlocker("composer-submit", true);
    setError("");
    const value = current.current;
    let stage: PublicationStage = "flushDraft";
    try {
      // A durable revision is required before publishing so interrupted retries share an identity.
      await flushDraft();
      if (current.current !== value) {
        throw new Error(
          "O rascunho mudou durante o salvamento. Publique novamente.",
        );
      }
      stage = "saveComposer";
      if (!revision.current)
        revision.current = await saveComposer(
          value,
          undefined,
          revision.current,
        );
      const publishedRevision = revision.current;
      stage = "prepareMemoryInput";
      const input = prepareMemoryInput(value);
      // Use durable attachment copies instead of transient browser File handles.
      const persisted = await loadComposer();
      if (
        persisted.revision !== publishedRevision ||
        persisted.attachments.length !== value.attachments.length ||
        current.current !== value
      ) {
        throw new Error("O rascunho mudou ou possui anexos indisponíveis. Publique novamente.");
      }
      stage = "db.plant";
      await db.plant(
        input,
        persisted.attachments.map(({ blob, name, id, original, originalName }) => ({
          blob,
          name,
          id,
          original,
          originalName,
        })),
        publishedRevision,
      );
      if (current.current !== value) {
        throw new Error(
          "A versão anterior foi publicada. As alterações recentes foram preservadas.",
        );
      }
      stage = "clearComposer";
      await clearComposer(undefined, publishedRevision);
      if (current.current !== value) return;
      dirty.current = false;
      current.current = null;
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* Legacy draft cleanup is best effort. */
      }
      setUpdateBlocker("composer", false);
      stage = "onPublished";
      await onPublished();
    } catch (e) {
      captureError(e, "diary.publish", stage);
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      publishing.current = false;
      setBusy(false);
      setUpdateBlocker("composer-submit", false);
    }
  }
  return { exporting, exportRecovery, submit };
}
