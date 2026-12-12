import { Orbit } from "lucide-react";
export function AstroDatePanel({
  date,
  skyTime,
  onDateChange,
  onTimeChange,
}: {
  date: string;
  skyTime: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
}) {
  return (
    <section className="astro-panel space-y-3 rounded-2xl border p-4">
      <h2 className="flex items-center gap-2 jardim-editorial text-xl">
        <Orbit className="size-5" /> Céu por data
      </h2>
      <input
        aria-label="Data do céu"
        type="date"
        className="astro-field"
        value={date}
        onChange={(event) => onDateChange(event.target.value)}
      />
      <input
        aria-label="Horário UTC do céu"
        type="time"
        className="astro-field"
        value={skyTime}
        onChange={(event) => onTimeChange(event.target.value)}
      />
      <p className="text-sm">
        Posições geocêntricas tropicais no horário UTC selecionado. Calculadas
        localmente.
      </p>
    </section>
  );
}
