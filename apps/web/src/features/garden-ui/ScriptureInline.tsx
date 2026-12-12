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
            className="inline rounded-sm font-medium text-inherit underline decoration-solid decoration-current/40 decoration-1 underline-offset-[5px] transition-colors duration-200 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {label}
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
