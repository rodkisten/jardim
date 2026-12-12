import { Card, CardContent } from "@rodkisten/girassol/react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { text, type FaithData } from "../../../utils/faith";
import { getSaintMonth } from "../../../utils/faith-cache";

export function FaithCalendar({
  data,
  date,
  onSelect,
}: {
  data?: FaithData;
  date: string;
  onSelect: (date: string) => void;
}) {
  const [year, month] = date.split("-").map(Number);
  const query = useQuery({
    queryKey: ["faith-saint-month", year, month],
    queryFn: ({ signal }) => getSaintMonth(year, month, signal),
    staleTime: 3600000,
    networkMode: "always",
  });
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  function move(delta: number) {
    onSelect(
      new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 10),
    );
  }
  return (
    <Card>
      <CardContent className="space-y-4">
        <CalendarDays className="size-5 text-primary" />
        <h2 className="font-semibold">Calendário litúrgico</h2>
        <p>{text(data?.calendar.celebration) || "Celebração indisponível"}</p>
        <p className="text-sm text-muted-foreground">
          {text(data?.calendar.liturgicalSeason)} {text(data?.calendar.color)}
        </p>
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => move(-1)}
            className="rounded-lg border p-2"
          >
            <ChevronLeft className="size-4" />
          </button>
          <h3 className="font-medium capitalize">{label}</h3>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => move(1)}
            className="rounded-lg border p-2"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => (
            <span key={day} className="text-muted-foreground">
              {day}
            </span>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={"empty-" + i} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const day = date.slice(0, 7) + "-" + String(i + 1).padStart(2, "0");
            const indexed = query.data?.days.some(
              (entry) => entry.date === day && entry.sourceUrl,
            );
            return (
              <button
                type="button"
                key={day}
                aria-pressed={date === day}
                onClick={() => onSelect(day)}
                className={
                  "min-h-10 rounded-lg border text-sm " +
                  (date === day
                    ? "border-primary bg-primary/15 font-semibold"
                    : "border-transparent hover:bg-muted")
                }
              >
                {i + 1}
                {indexed && (
                  <span className="mx-auto block size-1 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          {query.isPending
            ? "Consultando Canção Nova…"
            : query.data?.complete
              ? "Mês indexado · Canção Nova"
              : "Calendário da fonte incompleto ou indisponível."}
        </p>
        {data?.saints.items?.map((saint) => (
          <p key={saint.sourceUrl ?? text(saint.name)} className="text-sm">
            {text(saint.name)}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}
