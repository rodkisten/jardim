import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CalendarDays, ChevronLeft, ChevronRight, History } from "lucide-react";
import { Button, Input } from "@rodkisten/girassol/react";
import { useLifeViewState } from "./life-view-state";
import { LifeLoading } from "./LifeReadState";
import { LifeSoundtrack } from "./LifeSoundtrack";
import { MemoryCover } from "./MemoryCover";
import { anniversaryMemories, localCalendarDate, retrospectivePeriod, retrospectiveYears } from "./life-retrospective";
import { entryPeriod, monthLabel } from "./life-periods";
import { memoryDate, memoryTitle } from "./life-timeline";
import { temporalBounds } from "./life-intelligence";
import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { SemanticConnections } from "./SemanticConnections";

const months = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
const pageSize = 12;

function RememberedRow({ entry, onOpen }: { entry: LifeEntry; onOpen: (id: string) => void }) {
  return <button type="button" onClick={() => onOpen(entry.id)}
    className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <div className="min-w-0 flex-1">
      <p className="text-xs text-muted-foreground">{memoryDate(entry.temporal)} · {entry.kind === "seed" ? "Semente" : "Evento"}</p>
      <p className="mt-1 line-clamp-3 break-words text-sm font-medium">{memoryTitle(entry)}</p>
    </div>
    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
  </button>;
}

export function LifeRetrospective({ entries, contexts, onOpen, onContext, onCapture, onSemanticSearch }: {
  entries: LifeEntry[] | undefined;
  contexts: LifeContext[];
  onContext: (context: LifeContext) => void;
  onSemanticSearch: () => void;
  onOpen: (id: string) => void;
  onCapture: () => void;
}) {
  const today = localCalendarDate();
  const years = useMemo(() => retrospectiveYears(entries ?? []), [entries]);
  const [selectedYear, setSelectedYear] = useLifeViewState("epochs:year", "");
  const year = selectedYear || years[0] || today.slice(0, 4);
  const [yearInput, setYearInput] = useState("");
  const [month, setMonth] = useLifeViewState("epochs:month", "all");
  const [limit, setLimit] = useLifeViewState("epochs:limit", pageSize);
  const reduced = useReducedMotion();
  const yearEntries = useMemo(() => retrospectivePeriod(entries ?? [], year, "all"), [entries, year]);
  const selected = useMemo(() => retrospectivePeriod(yearEntries, year, month), [yearEntries, year, month]);
  const counts = useMemo(() => {
    const values = new Map<string, number>();
    for (const entry of yearEntries) {
      const key = entryPeriod(entry).month;
      values.set(key, (values.get(key) ?? 0) + 1);
    }
    return values;
  }, [yearEntries]);
  const rediscovery = selected.length ? selected[(Number(today.slice(-2)) - 1) % selected.length] : undefined;
  const anniversaries = useMemo(() => anniversaryMemories(entries ?? [], today), [entries, today]);
  const undated = entries?.filter((entry) => entry.temporal.precision === "unknown").length ?? 0;
  const events = selected.filter((entry) => entry.kind === "event").length;
  const bounds = month === "" ? null : temporalBounds({
    precision: month === "all" ? "year" : "month",
    value: month === "all" ? year : year + "-" + month,
    end: "", approximate: false,
  });
  function chooseYear(value: string) {
    setSelectedYear(value); setMonth("all"); setLimit(pageSize); setYearInput("");
  }
  function chooseMonth(value: string) { setMonth(value); setLimit(pageSize); }

  if (!entries) return <LifeLoading label="Abrindo sua história…" />;
  return (
    <section className="min-w-0 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-2xl tracking-tight">Épocas da vida</h2>
        <CalendarDays aria-hidden="true" className="size-5 text-primary" />
      </div>
      {anniversaries.length > 0 && <section className="space-y-2 rounded-2xl border border-border/70 bg-card p-3">
        <h3 className="flex items-center gap-2 font-serif text-xl"><History aria-hidden="true" className="size-5 text-primary" /> Neste dia, em outros anos</h3>
        {anniversaries.slice(0, 3).map((entry) => <RememberedRow key={entry.id} entry={entry} onOpen={onOpen} />)}
        {anniversaries.length > 3 && <p className="text-xs text-muted-foreground">{anniversaries.length} lembranças com dia exato registrado.</p>}
      </section>}
      <div className="space-y-3 rounded-2xl border border-border bg-card/65 p-3">
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label="Ano anterior" disabled={Number(year) <= 1000} onClick={() => chooseYear(String(Number(year) - 1))}><ChevronLeft aria-hidden="true" className="size-5" /></Button>
          <motion.h3 key={year} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} className="font-serif text-4xl tabular-nums" aria-live="polite">{year}</motion.h3>
          <Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label="Ano seguinte" disabled={Number(year) >= 9999} onClick={() => chooseYear(String(Number(year) + 1))}><ChevronRight aria-hidden="true" className="size-5" /></Button>
        </div>
        {years.length > 0 && <select aria-label="Ir para um ano com lembranças" className="min-h-11 w-full rounded-xl border border-border bg-background px-2 text-base" value={years.includes(year) ? year : ""} onChange={(event) => { if (event.target.value) chooseYear(event.target.value); }}>
          <option value="">Anos com lembranças</option>
          {years.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>}
        <form className="flex min-w-0 gap-2" onSubmit={(event) => { event.preventDefault(); if (/^[1-9]\d{3}$/.test(yearInput)) chooseYear(yearInput); }}>
          <Input aria-label="Outro ano" inputMode="numeric" maxLength={4} value={yearInput} onChange={(event) => setYearInput(event.target.value)} placeholder="Outro ano (AAAA)" className="min-h-11 min-w-0 flex-1 text-base" />
          <Button type="submit" variant="outline" className="min-h-11" disabled={!/^[1-9]\d{3}$/.test(yearInput)}>Ir</Button>
        </form>
        <div className="grid grid-cols-3 gap-1.5" aria-label="Meses do ano">
          {months.map((item) => <button key={item} type="button" aria-pressed={month === item} aria-label={monthLabel(item) + ", " + (counts.get(item) ?? 0) + " lembranças"}
            onClick={() => chooseMonth(item)} className="flex min-h-14 min-w-0 flex-col items-center justify-center rounded-xl border border-border/70 bg-background text-xs capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:text-primary">
            <span>{monthLabel(item).slice(0, 3)}</span><span className="font-semibold tabular-nums">{counts.get(item) ?? 0}</span>
          </button>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={month === "all" ? "default" : "outline"} aria-pressed={month === "all"} className="min-h-11 flex-1" onClick={() => chooseMonth("all")}>Ano inteiro</Button>
          <Button type="button" variant={month === "" ? "default" : "outline"} aria-pressed={month === ""} className="min-h-11 flex-1" onClick={() => chooseMonth("")}>Sem mês · {counts.get("") ?? 0}</Button>
        </div>
      </div>
      {rediscovery && (
        <SemanticConnections
          title="Redescobrir por significado"
          description={"A partir de “" + memoryTitle(rediscovery) + "”, encontre lembranças semelhantes inclusive de outras épocas."}
          entries={entries}
          contexts={contexts}
          anchorIds={[rediscovery.id]}
          onOpen={onOpen}
          onContext={onContext}
          onSearch={onSemanticSearch}
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-border bg-card p-3"><p className="text-2xl font-semibold tabular-nums">{events}</p><p className="text-xs text-muted-foreground">acontecimentos</p></div>
        <div className="rounded-2xl border border-border bg-card p-3"><p className="text-2xl font-semibold tabular-nums">{selected.length - events}</p><p className="text-xs text-muted-foreground">sementes</p></div>
      </div>
      <p className="text-xs text-muted-foreground">Contagem pelo início registrado, sem inventar meses ou dias. {undated > 0 && undated + " lembranças sem data ficam fora desta retrospectiva."}</p>
      {selected.length > 0 && <MemoryCover entryIds={selected.slice(0, 8).map((entry) => entry.id)} />}
      <section className="space-y-2">
        <h3 className="font-serif text-xl capitalize">{month === "all" ? year : month === "" ? year + " · sem mês" : monthLabel(month) + " de " + year}</h3>
        {selected.length ? selected.slice(0, limit).map((entry) => <RememberedRow key={entry.id} entry={entry} onOpen={onOpen} />) :
          <div className="space-y-2 rounded-2xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground"><p>Nenhuma lembrança com início registrado neste período.</p><Button type="button" variant="outline" className="min-h-11" onClick={onCapture}>Guardar lembrança</Button></div>}
        {selected.length > limit && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setLimit((value) => value + pageSize)}>Mostrar mais lembranças</Button>}
      </section>
      {bounds && <LifeSoundtrack key={bounds.start + bounds.end} {...bounds} />}
      {!bounds && <p className="text-xs text-muted-foreground">Selecione um mês ou o ano inteiro para consultar o histórico musical.</p>}
    </section>
  );
}
