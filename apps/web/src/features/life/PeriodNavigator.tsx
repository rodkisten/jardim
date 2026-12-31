import { Button } from "@rodkisten/girassol/react";
import { CalendarDays, ChevronLeft, ChevronRight, Grid2X2, List } from "lucide-react";
import type { LifeEntry } from "./store";
import { adjacentPeriods, allPeriods, entryPeriod, monthLabel, periodOptions, type PeriodFilter, type PeriodGranularity } from "./life-periods";

export function PeriodNavigator({ entries, filter, onFilter, granularity, onGranularity, mosaic, onMosaic }: {
  entries: LifeEntry[];
  filter: PeriodFilter;
  onFilter: (filter: PeriodFilter) => void;
  granularity: PeriodGranularity;
  onGranularity: (value: PeriodGranularity) => void;
  mosaic: boolean;
  onMosaic: (value: boolean) => void;
}) {
  const options = periodOptions(entries, filter);
  const adjacent = adjacentPeriods(entries, filter);
  const dated = entries.filter((entry) => entryPeriod(entry).year).length;
  return (
    <section className="space-y-3 rounded-2xl border border-border/60 bg-card/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium"><CalendarDays className="size-4 text-primary" /> Épocas</span>
        <div className="flex gap-1">
          <Button size="icon" variant={!mosaic ? "default" : "ghost"} className="size-11" aria-label="Linha do tempo" aria-pressed={!mosaic} onClick={() => onMosaic(false)}><List className="size-4" /></Button>
          <Button size="icon" variant={mosaic ? "default" : "ghost"} className="size-11" aria-label="Mosaico" aria-pressed={mosaic} onClick={() => onMosaic(true)}><Grid2X2 className="size-4" /></Button>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto" aria-label="Agrupar acontecimentos">
        {(["decade", "year", "month"] as const).map((item) => <Button key={item} variant={granularity === item ? "default" : "outline"} className="min-h-11 flex-1 shrink-0 rounded-xl px-2 text-xs"
          aria-pressed={granularity === item} onClick={() => onGranularity(item)}>{item === "decade" ? "Décadas" : item === "year" ? "Anos" : "Meses"}</Button>)}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <select aria-label="Década" className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-1 text-base" value={filter.decade} onChange={(event) => onFilter({ ...allPeriods, decade: event.target.value })}>
          <option value="all">Década</option>{options.decades.map((value) => <option key={value} value={value}>{value}s</option>)}
          <option value="">Sem data</option>
        </select>
        <select aria-label="Ano" className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-1 text-base" value={filter.year} onChange={(event) => onFilter({ ...filter, year: event.target.value, month: "all" })}>
          <option value="all">Ano</option>{options.years.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <select aria-label="Mês" className="min-h-11 min-w-0 rounded-lg border border-border bg-background px-1 text-base" value={filter.month} onChange={(event) => onFilter({ ...filter, month: event.target.value })}>
          <option value="all">Mês</option>{options.months.map((value) => <option key={value} value={value}>{monthLabel(value)}</option>)}<option value="">Sem mês</option>
        </select>
      </div>
      {filter.year !== "all" && filter.year && <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Período registrado anterior" disabled={!adjacent.older} onClick={() => { if (adjacent.older) onFilter(adjacent.older); }}><ChevronLeft aria-hidden="true" className="size-4" /></Button>
        <p aria-live="polite" className="text-center text-sm font-medium capitalize">{filter.month && filter.month !== "all" ? monthLabel(filter.month) + " de " : ""}{filter.year}{filter.month === "" ? " · sem mês" : ""}</p>
        <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Período registrado seguinte" disabled={!adjacent.newer} onClick={() => { if (adjacent.newer) onFilter(adjacent.newer); }}><ChevronRight aria-hidden="true" className="size-4" /></Button>
      </div>}
      <p className="text-xs tabular-nums text-muted-foreground">{dated} com data · {entries.length - dated} sem data</p>
    </section>
  );
}
