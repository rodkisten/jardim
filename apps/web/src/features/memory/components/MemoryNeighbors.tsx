import { DisplayDate } from "../../../components/DisplayDate";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { memoryTransitionEnabled } from "../../../utils/memory-transition";
import type { useMemoryDetail } from "../hooks/useMemoryDetail";
export function MemoryNeighbors({
  model,
}: {
  model: ReturnType<typeof useMemoryDetail>;
}) {
  const { newer, older, context, reader, index, memories } = model;
  return (
    <>
      <nav
        aria-label="Memórias vizinhas"
        className="grid grid-cols-2 gap-2 border-t border-border pt-4"
      >
        {[
          {
            item: newer,
            label: context?.sort === "oldest" ? "Mais antiga" : "Mais recente",
            Icon: ChevronLeft,
          },
          {
            item: older,
            label: context?.sort === "oldest" ? "Mais recente" : "Mais antiga",
            Icon: ChevronRight,
          },
        ].map(({ item, label, Icon }) =>
          item ? (
            <Link
              key={label}
              to="/memories/$id"
              params={{ id: item.id }}
              search={{
                context,
                reader: reader === "focus" ? reader : undefined,
              }}
              viewTransition={memoryTransitionEnabled()}
              resetScroll
              className="min-w-0 rounded-xl border border-border bg-card p-3 focus-visible:outline-primary"
            >
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {label}
              </span>
              <span className="mt-1 block truncate text-sm font-medium">
                {item.title}
              </span>
              <time
                className="text-xs text-muted-foreground"
                dateTime={item.createdAt}
              >
                {<DisplayDate value={item.createdAt} />}
              </time>
            </Link>
          ) : (
            <div
              key={label}
              className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground"
            >
              {Icon === ChevronLeft
                ? "Início dos registros"
                : "Fim dos registros"}
            </div>
          ),
        )}
      </nav>
      <p className="text-center text-xs text-muted-foreground">
        {index + 1} de {memories.length} memórias
      </p>
    </>
  );
}
