import { SurfaceLoading } from "../../../components/SurfaceState";
import { TimelineMotion } from "../../../components/TimelineMotion";
import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ChevronDown, Database, FileJson2, Filter, Search } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { ActivityStack } from "./ActivityStack";
import { activityStackKey } from "../lib/stack-key";
import { feedStacks } from "../../../utils/feed-stacks";
import { formatNumber } from "../lib/formatting";
import type {
  ActivityRecord,
  Overview,
  ActivityPageData,
  Source,
} from "../lib/types";
import type {
  InfiniteData,
  UseInfiniteQueryResult,
} from "@tanstack/react-query";
import { isPreview } from "../../../utils/preview";

export function ActivityArchive({
  items,
  products,
  archive,
}: {
  items: ActivityRecord[];
  products: Overview["products"];
  archive: UseInfiniteQueryResult<
    InfiniteData<ActivityPageData, unknown>,
    Error
  >;
}) {
  const navigate = useNavigate({ from: "/activity" });
  const filters = useSearch({ from: "/activity" });
  const [draft, setDraft] = useState(filters.q || "");
  useEffect(() => setDraft(filters.q || ""), [filters.q]);
  const dayFormat = new Intl.DateTimeFormat("sv-SE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const days = new Map<string, ActivityRecord[]>();
  for (const item of items) {
    const date = new Date(item.observedAt);
    const key = Number.isNaN(date.getTime())
      ? "unknown"
      : dayFormat.format(date);
    const group = days.get(key) ?? [];
    group.push(item);
    days.set(key, group);
  }
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="jardim-eyebrow text-primary">Histórico consultável</p>
          <h2 className="jardim-editorial mt-1 text-xl">Atividades</h2>
        </div>
        <span className="text-xs text-muted-foreground">
          {formatNumber(items.length)} carregadas
        </span>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void navigate({
            search: (old) => ({
              ...old,
              q: draft.trim().slice(0, 100) || undefined,
            }),
          });
        }}
      >
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <span className="sr-only">Buscar atividades</span>
          <input
            className="h-11 w-full rounded-xl border border-border bg-card pl-10 pr-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm"
            placeholder="Pesquisar no histórico"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={100}
          />
        </label>
        <Button className="h-11 rounded-xl" type="submit">
          Buscar
        </Button>
      </form>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-w-0 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5">
          <Filter className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Filtrar origem</span>
          <select
            className="h-11 min-w-0 w-full truncate bg-transparent text-base outline-none sm:text-sm"
            value={filters.source || ""}
            onChange={(e) =>
              void navigate({
                search: (old) => ({
                  ...old,
                  source: (e.target.value as Source) || undefined,
                }),
              })
            }
          >
            <option value="">Origens</option>
            <option value="google_my_activity">Google My Activity</option>
            <option value="youtube_history">YouTube</option>
            <option value="imdb">IMDb</option>
            <option value="netflix">Netflix</option>
          </select>
        </label>
        <label className="flex min-w-0 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5">
          <Database className="size-4 shrink-0 text-muted-foreground" />
          <span className="sr-only">Filtrar produto</span>
          <select
            className="h-11 min-w-0 w-full truncate bg-transparent text-base outline-none sm:text-sm"
            value={filters.product || ""}
            onChange={(e) =>
              void navigate({
                search: (old) => ({
                  ...old,
                  product: e.target.value || undefined,
                }),
              })
            }
          >
            <option value="">Produtos</option>
            {products.map((row) => (
              <option value={row.product} key={row.product}>
                {row.product} ({row.count})
              </option>
            ))}
          </select>
        </label>
      </div>
      {archive.isPending && !isPreview ? (
        <SurfaceLoading label="Consultando arquivo privado" count={3} media />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <FileJson2 className="mx-auto mb-3 size-7 text-muted-foreground" />
          <p className="font-medium">Nenhuma atividade encontrada</p>
          <p className="mt-1 text-sm text-muted-foreground">
            A captura pode ainda não ter sincronizado ou os filtros estão muito
            restritos.
          </p>
        </div>
      ) : (
        <div className="space-y-3" aria-label="Feed de atividades">
          {[...days].map(([day, records]) => (
            <section key={day} data-date-snap={day} className="space-y-3">
              <h3 className="feed-date-header border-b border-border py-2 text-sm font-medium capitalize text-muted-foreground">
                {day === "unknown"
                  ? "Data desconhecida"
                  : new Intl.DateTimeFormat("pt-BR", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    }).format(new Date(day + "T12:00:00Z"))}
              </h3>
              {feedStacks(
                records,
                activityStackKey,
                (item) => item.observedAt,
              ).map((stack) => (
                <TimelineMotion
                  key={stack[0]!.id}
                  className="[content-visibility:auto] [contain-intrinsic-size:auto_160px]"
                >
                  <ActivityStack items={stack} />
                </TimelineMotion>
              ))}
            </section>
          ))}
        </div>
      )}
      {archive.hasNextPage && (
        <Button
          variant="outline"
          className="w-full"
          disabled={archive.isFetchingNextPage}
          onClick={() => void archive.fetchNextPage()}
        >
          {archive.isFetchingNextPage
            ? "Carregando…"
            : "Carregar mais atividades"}{" "}
          <ChevronDown className="size-4" />
        </Button>
      )}
    </section>
  );
}
