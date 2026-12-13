import { useMemo, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { Link } from "@tanstack/react-router";
import { LectioBiblePreview } from "./LectioBiblePreview";
import { parseScriptureReference } from "../pages/scripture-reference";

export type ScriptureTarget = { label: string; anchor: HTMLElement };

export function ScripturePassage({
  label,
  close,
}: {
  label: string;
  close: ReactNode;
}) {
  const reference = parseScriptureReference(label);
  if (!reference) return null;
  const params = { book: reference.book, chapter: String(reference.chapter) };
  const path =
    "/fe/biblia/" +
    params.book +
    "/" +
    params.chapter +
    (reference.verses ? "/" + reference.verses : "");
  return (
    <>
      <LectioBiblePreview path={path} />
      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          to="/fe/biblia/$book/$chapter"
          params={params}
          className="underline"
        >
          Ler capítulo
        </Link>
        <Link to="/fe/biblia" className="underline">
          Bíblia inteira
        </Link>
        {close}
      </div>
    </>
  );
}

/** One floating layer for the whole book, mounted only when a reference is opened. */
export function ScriptoriumBiblePopover({
  target,
  onClose,
}: {
  target: ScriptureTarget;
  onClose: () => void;
}) {
  const virtualRef = useMemo(
    () => ({ current: target.anchor }),
    [target.anchor],
  );
  return (
    <Popover.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Popover.Anchor virtualRef={virtualRef} />
      <Popover.Portal>
        <Popover.Content
          aria-label={target.label}
          align="start"
          collisionPadding={12}
          sideOffset={8}
          className="z-[150] max-h-[70dvh] w-[min(26rem,calc(100vw-24px))] space-y-2 overflow-auto rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-xl"
          style={{
            backgroundColor: "light-dark(#ffffff, #202024)",
            isolation: "isolate",
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (target.anchor.isConnected)
              target.anchor.focus({ preventScroll: true });
          }}
        >
          <ScripturePassage
            label={target.label}
            close={<Popover.Close className="ml-auto">Fechar</Popover.Close>}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
