import { Link } from "@tanstack/react-router";
import { BookOpen, ArrowUpRight } from "lucide-react";
import { Popover } from "radix-ui";
import { LectioBiblePreview } from "../faith/components/LectioBiblePreview";
import type { GardenBlock } from "./schema";

export function BibleReferenceWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "bible-reference" }>;
}) {
  const label =
    block.title ??
    block.book.replaceAll("-", " ") +
      " " +
      block.chapter +
      (block.verses ? ":" + block.verses : "");
  const params = { book: block.book, chapter: String(block.chapter) };
  const search = { edition: block.edition };
  const path =
    "/fe/biblia/" +
    block.book +
    "/" +
    block.chapter +
    (block.verses ? "/" + block.verses : "");
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg border border-border bg-card p-2.5 text-left text-foreground hover:bg-accent"
        >
          <BookOpen className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 font-medium capitalize">{label}</span>
          <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 max-h-[70dvh] w-[min(26rem,calc(100vw-24px))] space-y-3 overflow-y-auto rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg"
        >
          <LectioBiblePreview path={path} preferredEdition={block.edition} />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <Link
              to="/fe/biblia/$book/$chapter"
              params={params}
              search={search}
              className="underline"
            >
              Ler capítulo
            </Link>
            {block.verses && (
              <Link
                to="/fe/biblia/$book/$chapter/$verses"
                params={{ ...params, verses: block.verses }}
                search={search}
                className="underline"
              >
                Abrir passagem
              </Link>
            )}
            <Link to="/fe/biblia" className="underline">
              Bíblia inteira
            </Link>
            <Popover.Close className="ml-auto text-muted-foreground">
              Fechar
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
