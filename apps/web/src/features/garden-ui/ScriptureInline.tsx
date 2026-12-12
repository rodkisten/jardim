import "./scripture-ink.css";
import { Popover } from "radix-ui";
import { Link } from "@tanstack/react-router";
import { LectioBiblePreview } from "../faith/components/LectioBiblePreview";
import { parseScriptureReference } from "../faith/pages/scripture-reference";

export function ScriptureInline({ label }: { label: string }) {
  const reference = parseScriptureReference(label);
  if (!reference) return <span>{label}</span>;
  const params = { book: reference.book, chapter: String(reference.chapter) };
  const path =
    "/fe/biblia/" +
    params.book +
    "/" +
    params.chapter +
    (reference.verses ? "/" + reference.verses : "");
  return (
    <span className="inline">
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="scripture-ink relative inline rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {label}
            <svg aria-hidden="true" viewBox="0 0 100 8" preserveAspectRatio="none" className="scripture-stroke">
              <path className="stroke-pencil" d="M1 4 Q25 2 49 4 T99 3 M5 5 L42 4 M55 5 L96 4" />
              <path className="stroke-brush" d="M1 4 Q48 0 99 3 L96 6 Q45 4 2 7Z" />
              <path className="stroke-hand" d="M1 4 C22 0 42 7 65 3 S88 2 99 4" />
              <path className="stroke-double" d="M1 2 Q48 0 99 3 M5 6 Q52 3 96 6" />
              <path className="stroke-highlight" d="M1 2 Q45 0 99 2 L98 7 Q48 8 1 6Z" />
            </svg>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            aria-label={label}
            align="start"
            collisionPadding={12}
            sideOffset={8}
            style={{ backgroundColor: "light-dark(#ffffff, #202024)", isolation: "isolate" }}
            className="z-[110] max-h-[70dvh] w-[min(26rem,calc(100vw-24px))] space-y-2 overflow-auto rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-xl"
          >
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
              <Popover.Close className="ml-auto">Fechar</Popover.Close>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </span>
  );
}
