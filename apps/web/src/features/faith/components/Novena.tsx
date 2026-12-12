import { useEffect, useState } from "react";
import Dexie, { type Table } from "dexie";
import { Button } from "@rodkisten/girassol/react";
import { Check, CalendarDays } from "lucide-react";

type Journey = { id: string; days: string[] };
class NovenaDB extends Dexie {
  journeys!: Table<Journey, string>;
  constructor() {
    super("jardim-novenas");
    this.version(1).stores({ journeys: "id" });
  }
}
const db = new NovenaDB();
const themes = [
  "Confiança",
  "Esperança",
  "Humildade",
  "Perdão",
  "Caridade",
  "Paciência",
  "Gratidão",
  "Perseverança",
  "Entrega",
];
const catalog = [
  {
    id: "jose",
    name: "São José",
    prayer:
      "São José, rogai por nós e ajudai-nos a servir a Deus com fidelidade.",
  },
  {
    id: "maria",
    name: "Nossa Senhora",
    prayer: "Maria, Mãe de Deus, intercedei por nós e conduzi-nos a Jesus.",
  },
  {
    id: "espirito",
    name: "Espírito Santo",
    prayer:
      "Vinde, Espírito Santo, iluminai nosso coração e fortalecei nossa fé.",
  },
];
export function Novena() {
  const [id, setId] = useState(catalog[0].id);
  const [records, setRecords] = useState<Journey[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void db.journeys
      .toArray()
      .then((rows) => {
        if (active) {
          setRecords(rows);
          setReady(true);
        }
      })
      .catch(() => {
        if (active) setError("Histórico local indisponível.");
      });
    return () => {
      active = false;
    };
  }, []);
  const item = catalog.find((entry) => entry.id === id) ?? catalog[0];
  const days = records.find((entry) => entry.id === id)?.days ?? [];
  const count = days.length;
  const today = new Date().toLocaleDateString("sv-SE");
  const doneToday = days.includes(today);
  async function complete() {
    if (!ready || busy || count >= 9 || doneToday) return;
    setBusy(true);
    try {
      const record = await db.transaction("rw", db.journeys, async () => {
        const previous = (await db.journeys.get(id))?.days ?? [];
        const next = {
          id,
          days:
            previous.includes(today) || previous.length >= 9
              ? previous
              : [...previous, today],
        };
        await db.journeys.put(next);
        return next;
      });
      setRecords((old) => [...old.filter((entry) => entry.id !== id), record]);
      setError("");
    } catch {
      setError("Não foi possível salvar o dia.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Roteiros devocionais autorais de nove dias, inspirados na tradição
        católica. Não são textos oficiais de novenas.
      </p>
      <div className="flex flex-wrap gap-2">
        {catalog.map((entry) => (
          <Button
            key={entry.id}
            variant={id === entry.id ? "default" : "outline"}
            onClick={() => setId(entry.id)}
          >
            {entry.name}
          </Button>
        ))}
      </div>
      <article className="space-y-5 rounded-2xl border border-border bg-card p-5">
        <CalendarDays className="size-8 text-primary" />
        <h2 className="jardim-editorial text-3xl">{item.name}</h2>
        <p className="text-sm text-muted-foreground">
          {count} de 9 dias concluídos
        </p>
        <div className="grid grid-cols-9 gap-1">
          {themes.map((theme, index) => (
            <span
              key={theme}
              aria-label={
                theme + (index < count ? ": concluído" : ": pendente")
              }
              className={
                index < count
                  ? "grid aspect-square place-items-center rounded-lg bg-primary text-primary-foreground"
                  : "grid aspect-square place-items-center rounded-lg bg-muted text-xs"
              }
            >
              {index < count ? <Check className="size-4" /> : index + 1}
            </span>
          ))}
        </div>
        {count < 9 ? (
          <>
            <h3 className="jardim-editorial text-xl">
              Dia {doneToday ? count : count + 1} ·{" "}
              {themes[doneToday ? count - 1 : count]}
            </h3>
            <p className="font-serif text-lg leading-relaxed">{item.prayer}</p>
            <p className="text-sm">
              Reserve um momento de silêncio e apresente a Deus sua intenção.
            </p>
            <Button
              disabled={!ready || busy || doneToday}
              onClick={() => void complete()}
            >
              {doneToday
                ? "Oração de hoje concluída"
                : "Concluir oração do dia"}
            </Button>
          </>
        ) : (
          <p>Jornada concluída. Que a oração continue presente em sua vida.</p>
        )}
      </article>
      <h3 className="jardim-editorial text-xl">Histórico da jornada</h3>
      {days.map((date, index) => (
        <p
          key={date}
          className="flex justify-between border-b border-border py-2 text-sm"
        >
          <span>
            Dia {index + 1} · {themes[index]}
          </span>
          <span className="text-muted-foreground">{date}</span>
        </p>
      ))}
      {!count && (
        <p className="text-sm text-muted-foreground">
          Sua jornada começa com a primeira oração.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
