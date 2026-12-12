import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import {
  writeComposerJournal,
  acknowledgeComposerJournal,
} from "../../../utils/composer-journal";
import { measureAsync } from "../../../utils/editor-performance";
import {
  ComposerConflictError,
  saveComposer,
  type ComposerSnapshot,
} from "../../../utils/composer-store";
import { setUpdateBlocker } from "../../../utils/update-guard";

type DraftPersistenceOptions = {
  mounted: MutableRefObject<boolean>;
  onSaved: (value: ComposerSnapshot) => void;
};

export function useDiaryDraftPersistence({
  mounted,
  onSaved,
}: DraftPersistenceOptions) {
  const [snapshot, setSnapshot] = useState<ComposerSnapshot | null>(null);
  const [storageError, setStorageError] = useState("");
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState(false);
  const revision = useRef<string | undefined>(undefined);
  const conflicted = useRef(false);
  const current = useRef<ComposerSnapshot | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const journalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function checkpoint() {
    if (journalTimer.current !== null) clearTimeout(journalTimer.current);
    journalTimer.current = null;
    const value = current.current;
    return value && dirty.current
      ? writeComposerJournal(value, revision.current)
      : undefined;
  }
  function flushDraft() {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const value = current.current;
    if (conflicted.current) return Promise.reject(new ComposerConflictError());
    if (!value || !dirty.current) return queue.current;
    const token = checkpoint();
    dirty.current = false;
    const write = queue.current
      .catch(() => undefined)
      .then(async () => {
        if (conflicted.current) throw new ComposerConflictError();
        try {
          revision.current = await measureAsync("dexie.save", () =>
            saveComposer(value, undefined, revision.current),
          );
        } catch (cause) {
          if (cause instanceof ComposerConflictError) {
            conflicted.current = true;
            setConflict(true);
          }
          throw cause;
        }
      });
    queue.current = write;
    void write
      .then(() => {
        acknowledgeComposerJournal(token);
        if (current.current === value) {
          setPending(false);
          onSaved({ ...value, revision: revision.current });
          setStorageError("");
          setUpdateBlocker("composer", false);
        }
      })
      .catch((cause) => {
        if (cause instanceof ComposerConflictError) {
          setStorageError(cause.message);
          setPending(false);
          dirty.current = true;
        }
        if (current.current === value) {
          setPending(false);
          dirty.current = true;
          setStorageError(
            cause instanceof Error
              ? `${cause.name}: ${cause.message}`
              : String(cause),
          );
        }
      });
    return write;
  }
  const change = useCallback((value: ComposerSnapshot) => {
    if (!mounted.current) return;
    current.current = value;
    setSnapshot(value);
    dirty.current = true;
    if (journalTimer.current === null) {
      journalTimer.current = setTimeout(checkpoint, 250);
    }
    setPending(true);
    setUpdateBlocker("composer", true);
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void flushDraft().catch(() => undefined);
    }, 400);
  }, []);
  useEffect(() => {
    const flush = () => {
      void flushDraft().catch(() => undefined);
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
  return {
    snapshot,
    setSnapshot,
    storageError,
    pending,
    conflict,
    revision,
    conflicted,
    current,
    dirty,
    flushDraft,
    change,
  };
}
