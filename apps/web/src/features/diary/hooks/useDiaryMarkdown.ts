import { useEffect, useId, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { RichDocument } from "@rodkisten/jardim-contracts";
import { recordPerformance } from "../../../utils/editor-performance";
import {
  describeMarkdownMismatch,
  hasGardenMarkdown,
  markdownRoundTripMatches,
  normalizeLegacyTables,
} from "../../../utils/markdown-engine";
import { renderInWorker } from "../../../utils/markdown-worker-client";
import { setUpdateBlocker } from "../../../utils/update-guard";

export function useDiaryMarkdownState(initialMarkdown: string | null = null) {
  const [markdown, setMarkdown] = useState<string | null>(initialMarkdown);
  const [split, setSplit] = useState(false);
  const [markdownError, setMarkdownError] = useState("");
  const blocker = useId();
  const applying = useRef(false);
  const [conversionPending, setConversionPending] = useState(
    initialMarkdown !== null,
  );
  const validatedSource = useRef<string | null>(null);
  const [previewSource, setPreviewSource] = useState("");
  const [previewHtml, setPreviewHtml] = useState("");

  useEffect(() => {
    if (!split) return;
    let active = true;
    void renderInWorker(previewSource)
      .then((html) => {
        if (active) setPreviewHtml(html);
      })
      .catch(() => {
        if (active) setPreviewHtml("");
      });
    return () => {
      active = false;
    };
  }, [split, previewSource]);

  return {
    markdown,
    setMarkdown,
    split,
    setSplit,
    markdownError,
    setMarkdownError,
    blocker,
    applying,
    conversionPending,
    validatedSource,
    setConversionPending,
    setPreviewSource,
    previewHtml,
  };
}

export function useDiaryMarkdownConversion(
  editor: Editor | null,
  state: ReturnType<typeof useDiaryMarkdownState>,
  onChange: (body: string, document: RichDocument | null) => void,
) {
  const {
    markdown,
    blocker,
    applying,
    setConversionPending,
    setPreviewSource,
    setMarkdownError,
    validatedSource,
  } = state;

  useEffect(() => {
    return () => setUpdateBlocker("markdown:" + blocker, false);
  }, [blocker]);

  const latestChange = useRef(onChange);
  latestChange.current = onChange;

  useEffect(() => {
    if (!editor || markdown === null) return;
    setConversionPending(true);
    setUpdateBlocker("markdown:" + blocker, true);

    const timer = setTimeout(() => {
      if (markdown === editor.getMarkdown()) {
        const parsed = RichDocument.safeParse(editor.getJSON());
        if (parsed.success) {
          latestChange.current(
            hasGardenMarkdown(markdown) ? markdown : editor.getText(),
            parsed.data,
          );
        } else {
          validatedSource.current = null;
          latestChange.current(markdown, null);
          setMarkdownError(
            parsed.error.issues
              .map((issue) => issue.path.join(".") + ": " + issue.message)
              .join("; "),
          );
          setConversionPending(false);
          return;
        }
        validatedSource.current = markdown;
        setPreviewSource(markdown);
        setMarkdownError("");
        setConversionPending(false);
        setUpdateBlocker("markdown:" + blocker, false);
        return;
      }

      setPreviewSource(markdown);
      const started = performance.now();
      const previous = editor.getJSON();

      try {
        applying.current = true;
        const applied = editor.commands.setContent(
          normalizeLegacyTables(markdown),
          {
            contentType: "markdown",
            emitUpdate: false,
            errorOnInvalidContent: true,
          },
        );
        if (!applied) {
          throw new Error("Não foi possível converter o documento.");
        }
        const serialized = editor.getMarkdown();
        if (!markdownRoundTripMatches(markdown, serialized)) {
          throw new Error(describeMarkdownMismatch(markdown, serialized));
        }
        const rawJson = editor.getJSON();
        const parsed = RichDocument.safeParse(rawJson);
        if (!parsed.success) {
          throw new Error(
            parsed.error.issues
              .map((issue) => issue.path.join(".") + ": " + issue.message)
              .join("; ") +
              " (JSON: " +
              JSON.stringify(rawJson).length +
              " caracteres)",
          );
        }
        validatedSource.current = markdown;
        setMarkdownError("");
        setUpdateBlocker("markdown:" + blocker, false);
        latestChange.current(
          hasGardenMarkdown(markdown) ? markdown : editor.getText(),
          parsed.data,
        );
      } catch (error) {
        validatedSource.current = null;
        latestChange.current(markdown, null);
        editor.commands.setContent(previous, { emitUpdate: false });
        setMarkdownError(
          error instanceof Error ? error.message : String(error),
        );
        setUpdateBlocker("markdown:" + blocker, true);
      } finally {
        applying.current = false;
        setConversionPending(false);
        recordPerformance("tiptap.conversion", started);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [
    markdown,
    editor,
    blocker,
    applying,
    setConversionPending,
    setPreviewSource,
    setMarkdownError,
    validatedSource,
  ]);
}
