import { useRef, useState, type MutableRefObject } from "react";
import { mediaTypes } from "@rodkisten/jardim-contracts";
import {
  optimizeImage,
  type CompressionResult,
} from "../../../utils/image-compression";
import { defaultImageOptions } from "../../../utils/image-options";
import {
  appendAttachments,
  replaceAttachment,
  type ComposerAttachment,
  type ComposerSnapshot,
} from "../../../utils/composer-store";
import { setUpdateBlocker } from "../../../utils/update-guard";

type DiaryMediaOptions = {
  busy: boolean;
  mounted: MutableRefObject<boolean>;
  current: MutableRefObject<ComposerSnapshot | null>;
  change: (value: ComposerSnapshot) => void;
  flushDraft: () => Promise<unknown>;
  setError: (error: string) => void;
};

export function useDiaryMedia({
  busy,
  mounted,
  current,
  change,
  flushDraft,
  setError,
}: DiaryMediaOptions) {
  const [options, setOptions] = useState(defaultImageOptions),
    [results, setResults] = useState<CompressionResult[]>([]),
    [progress, setProgress] = useState(""),
    [processing, setProcessing] = useState(false);
  const compressionLock = useRef(false);
  const imageQueue = useRef<Promise<void>>(Promise.resolve());
  const pendingImports = useRef(0);
  async function importFiles(files: File[], targetNoteId?: string) {
    if (busy || !current.current || !files.length) return;
    if (compressionLock.current) {
      setError("Aguarde a substituição ou recompressão atual.");
      return;
    }
    try {
      const latest = current.current;
      // Reserve stable IDs and insert the original immediately, before optimization.
      const attachments = appendAttachments(
        latest.attachments,
        files,
        mediaTypes,
        true,
      );
      const added = attachments.filter(
        (a) => !latest.attachments.some((old) => old.id === a.id),
      );
      if (!added.length) return;
      const ids = added.map((a) => a.id!);
      const staged = attachments.map((a) =>
        ids.includes(a.id!) && a.blob.type.startsWith("image/")
          ? { ...a, optimizing: true }
          : a,
      );
      change({ ...latest, attachments: staged });
      if (targetNoteId)
        window.dispatchEvent(
          new CustomEvent("jardim:insert-attachments", {
            detail: { noteId: targetNoteId, ids },
          }),
        );
      void flushDraft().catch(() => undefined);
      const images = added.filter((a) => a.blob.type.startsWith("image/"));
      if (!images.length) return;
      await queueImages(images);
    } catch (cause) {
      setError(String(cause));
    }
  }
  async function queueImages(images: ComposerAttachment[]) {
    pendingImports.current++;
    setProcessing(true);
    setUpdateBlocker("image-compression", true);
    const task = imageQueue.current
      .catch(() => undefined)
      .then(async () => {
        const batch: CompressionResult[] = [];
        for (const item of images) {
          if (!mounted.current) break;
          if (!current.current?.attachments.some((a) => a.id === item.id))
            continue;
          try {
            setProgress("Otimizando " + item.name);
            const result = await optimizeImage(
              new File([item.blob], item.name, {
                type: item.blob.type,
                lastModified: item.lastModified,
              }),
              options,
            );
            if (!mounted.current) break;
            batch.push(result);
            const now = current.current;
            if (!now) continue;
            const existing = now.attachments.find((a) => a.id === item.id);
            if (!existing || existing.blob !== item.blob) continue;
            const next =
              result.status === "fallback"
                ? now.attachments
                : replaceAttachment(
                    now.attachments,
                    item.id!,
                    result.file,
                    mediaTypes,
                  );
            change({
              ...now,
              attachments: next.map((a) =>
                a.id === item.id ? { ...a, optimizing: false } : a,
              ),
            });
            if (result.status === "fallback") setError(result.reason);
          } catch (cause) {
            if (!mounted.current) break;
            const now = current.current;
            if (now)
              change({
                ...now,
                attachments: now.attachments.map((a) =>
                  a.id === item.id ? { ...a, optimizing: false } : a,
                ),
              });
            setError(String(cause));
          }
        }
        if (mounted.current) setResults((old) => [...old, ...batch].slice(-20));
      })
      .finally(() => {
        pendingImports.current--;
        if (!mounted.current) return;
        if (!pendingImports.current) {
          setProcessing(false);
          setProgress("");
          setUpdateBlocker("image-compression", false);
        }
        void flushDraft().catch(() => undefined);
      });
    imageQueue.current = task;
    await task;
  }
  async function replaceMedia(id: string, file: File) {
    if (busy || compressionLock.current || pendingImports.current) {
      setError("Aguarde a otimização atual.");
      return;
    }
    const previous = current.current?.attachments.find((a) => a.id === id);
    if (
      !previous ||
      !file.type.startsWith("image/") ||
      file.size > 24 * 1024 * 1024
    ) {
      setError("Selecione uma imagem de até 24 MB.");
      return;
    }
    compressionLock.current = true;
    setProcessing(true);
    setUpdateBlocker("image-compression", true);
    try {
      const result = await optimizeImage(file, options);
      if (!mounted.current) return;
      const latest = current.current;
      if (!latest || latest.attachments.find((a) => a.id === id) !== previous)
        return;
      // Validate the replacement before discarding the previous original.
      const replacement = replaceAttachment(
        latest.attachments,
        id,
        result.file,
        mediaTypes,
      ).map((a) =>
        a.id === id
          ? { ...a, original: file, originalName: file.name, optimizing: false }
          : a,
      );
      change({ ...latest, attachments: replacement });
      setResults([result]);
      setError(result.status === "fallback" ? result.reason : "");
      await flushDraft();
    } catch (cause) {
      setError(String(cause));
    } finally {
      compressionLock.current = false;
      setProcessing(false);
      setUpdateBlocker("image-compression", false);
    }
  }
  async function recompress(id: string) {
    if (compressionLock.current || pendingImports.current || busy) return;
    const attachment = current.current?.attachments.find((a) => a.id === id);
    if (!attachment) return;
    compressionLock.current = true;
    setProcessing(true);
    setUpdateBlocker("image-compression", true);
    setProgress("Recomprimindo…");
    try {
      const source = new File(
        [attachment.original ?? attachment.blob],
        attachment.originalName ?? attachment.name,
        {
          type: (attachment.original ?? attachment.blob).type,
          lastModified: attachment.lastModified,
        },
      );
      const result = await optimizeImage(source, options);
      if (!mounted.current) return;
      setResults([result]);
      if (result.status === "fallback") {
        setError(result.reason);
        return;
      }
      const latest = current.current;
      if (latest?.attachments.some((a) => a.id === id && a === attachment))
        change({
          ...latest,
          attachments: replaceAttachment(
            latest.attachments,
            id,
            result.file,
            mediaTypes,
          ),
        });
      setError("");
    } catch (e) {
      setError(String(e));
    } finally {
      compressionLock.current = false;
      setProcessing(false);
      setProgress("");
      setUpdateBlocker("image-compression", false);
    }
  }
  return {
    options,
    setOptions,
    results,
    setResults,
    progress,
    processing,
    compressionLock,
    pendingImports,
    importFiles,
    queueImages,
    replaceMedia,
    recompress,
  };
}
