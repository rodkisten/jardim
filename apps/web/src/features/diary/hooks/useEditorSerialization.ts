import { useCallback, useEffect, useRef } from "react";
import { hasGardenMarkdown } from "../../../utils/markdown-engine";
import { RichDocument } from "@rodkisten/jardim-contracts";

export function useEditorSerialization(
  onChange: (body: string, document: RichDocument) => void,
) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const serializationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingEditor = useRef<import("@tiptap/core").Editor | null>(null);
  const publishLatest = useCallback(() => {
    if (serializationTimer.current !== null)
      clearTimeout(serializationTimer.current);
    serializationTimer.current = null;
    const instance = pendingEditor.current;
    if (!instance || instance.isDestroyed) return;
    pendingEditor.current = null;
    const parsed = RichDocument.safeParse(
      JSON.parse(JSON.stringify(instance.getJSON())),
    );
    if (parsed.success) {
      const markdown = instance.getMarkdown();
      onChangeRef.current(
        hasGardenMarkdown(markdown) ? markdown : instance.getText(),
        parsed.data,
      );
    }
  }, []);
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") publishLatest();
    };
    document.addEventListener("visibilitychange", onHidden, true);
    window.addEventListener("pagehide", publishLatest, true);
    return () => {
      document.removeEventListener("visibilitychange", onHidden, true);
      window.removeEventListener("pagehide", publishLatest, true);
      publishLatest();
    };
  }, [publishLatest]);
  return { pendingEditor, serializationTimer, publishLatest };
}
