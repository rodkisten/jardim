import { db as garden } from "../../../utils/db";
import { LectioBibleLink } from "./LectioBibleLink";
import { LectioStudy } from "./LectioStudy";
import { useEffect, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { BookOpen, Heart, Sunrise, Sprout, Brain } from "lucide-react";
import Dexie, { type Table } from "dexie";

type Journey = {
  date: string;
  step: number;
  notes: string[];
  completed: boolean;
};
class LectioDB extends Dexie {
  journeys!: Table<Journey, string>;
  constructor() {
    super("jardim-lectio");
    this.version(1).stores({ journeys: "date" });
  }
}
const store = new LectioDB();
const stages = [
  {
    name: "Lectio",
    subtitle: "Leitura",
    icon: BookOpen,
    question: "O que o texto diz?",
  },
  {
    name: "Meditatio",
    subtitle: "Meditação",
    icon: Brain,
    question: "O que esta Palavra desperta em mim?",
  },
  {
    name: "Oratio",
    subtitle: "Oração",
    icon: Heart,
    question: "O que desejo dizer a Deus?",
  },
  {
    name: "Contemplatio",
    subtitle: "Contemplação",
    icon: Sunrise,
    question: "Permaneça em silêncio, sem pressa.",
  },
  {
    name: "Actio",
    subtitle: "Ação",
    icon: Sprout,
    question: "Qual atitude concreta posso assumir hoje?",
  },
];
export function Lectio({
  date,
  passages,
}: {
  date: string;
  passages: { label: string; content: string; reference?: string }[];
}) {
  const [journey, setJourney] = useState<Journey>({
    date,
    step: 0,
    notes: ["", "", "", "", ""],
    completed: false,
  });
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(120);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    let active = true;
    store.journeys
      .get(date)
      .then((value) => {
        if (active) {
          if (value) setJourney(value);
          setReady(true);
        }
      })
      .catch(() => {
        if (active) setError("Não foi possível abrir suas reflexões locais.");
      });
    return () => {
      active = false;
    };
  }, [date]);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      setRemaining(Math.max(0, remaining - 1));
      if (remaining <= 1) setRunning(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, [running, remaining]);
  async function update(next: Journey) {
    setJourney(next);
    try {
      await store.journeys.put(next);
      setError("");
    } catch {
      setError("Não foi possível salvar neste dispositivo.");
    }
  }
  const stage = stages[journey.step],
    Icon = stage.icon;
  return (
    <section className="space-y-6">
      <div className="grid grid-cols-5 gap-1" aria-label="Etapas da jornada">
        {stages.map((s, i) => (
          <button
            key={s.name}
            type="button"
            disabled={!ready}
            aria-label={s.name}
            aria-current={i === journey.step ? "step" : undefined}
            onClick={() => {
              setRunning(false);
              void update({ ...journey, step: i, completed: false });
            }}
            className={
              i <= journey.step
                ? "h-2 rounded-full bg-primary"
                : "h-2 rounded-full bg-muted"
            }
          />
        ))}
      </div>
      <header className="space-y-3 py-8 text-center">
        <Icon className="mx-auto size-10 text-primary" />
        <p className="jardim-eyebrow">
          Etapa {journey.step + 1} de 5 · {stage.subtitle}
        </p>
        <h2 className="jardim-editorial text-4xl">{stage.name}</h2>
        <p className="text-lg text-muted-foreground">{stage.question}</p>
      </header>
      {journey.step === 0 &&
        (passages.length ? (
          passages.map((p, i) => (
            <details key={i}>
              <summary className="text-sm font-medium">{p.label}</summary>
              <p className="mt-3 whitespace-pre-wrap font-serif text-lg leading-relaxed">
                {p.content}
              </p>
              {p.reference && p.reference !== p.label && (
                <p className="text-xs text-muted-foreground">{p.reference}</p>
              )}
              <LectioBibleLink label={p.reference ?? p.label} />
            </details>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">
            Aguardando as leituras do dia.
          </p>
        ))}
      {journey.step === 3 && (
        <div className="space-y-2 text-center">
          <p className="text-4xl tabular-nums">
            {Math.floor(remaining / 60)}:
            {String(remaining % 60).padStart(2, "0")}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              if (!remaining) setRemaining(120);
              setRunning(!running);
            }}
          >
            {running ? "Pausar" : "Iniciar silêncio"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setRunning(false);
              setRemaining(120);
            }}
          >
            Reiniciar
          </Button>
        </div>
      )}
      <LectioStudy
        date={date}
        enabled={passages.length > 0}
        step={journey.step}
      />
      <textarea
        aria-label="Reflexão pessoal"
        disabled={!ready}
        value={journey.notes[journey.step]}
        onChange={(e) => {
          const notes = [...journey.notes];
          notes[journey.step] = e.target.value;
          void update({ ...journey, notes });
        }}
        placeholder="Escreva sua reflexão…"
        className="min-h-36 w-full rounded-xl border border-border bg-background p-4 text-base"
      />
      <p className="text-xs text-muted-foreground">
        Reflexões privadas, salvas apenas neste dispositivo.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-between">
        <Button
          variant="outline"
          disabled={!ready || journey.step === 0}
          onClick={() => {
            setRunning(false);
            void update({
              ...journey,
              step: journey.step - 1,
              completed: false,
            });
          }}
        >
          Voltar
        </Button>
        <Button
          disabled={!ready}
          onClick={() => {
            setRunning(false);
            void update(
              journey.step === 4
                ? { ...journey, completed: true }
                : { ...journey, step: journey.step + 1 },
            );
          }}
        >
          {journey.step === 4 ? "Concluir" : "Continuar"}
        </Button>
      </div>
      {journey.completed && (
        <div className="space-y-2">
          <p role="status" className="text-sm text-primary">
            Jornada concluída. Você pode revisitá-la quando quiser.
          </p>
          <Button
            variant="outline"
            disabled={
              exporting || exported || !journey.notes.some((n) => n.trim())
            }
            onClick={async () => {
              if (
                !window.confirm(
                  "Guardar reflexões na timeline? Elas poderão ser sincronizadas com sua conta.",
                )
              )
                return;
              setExporting(true);
              try {
                await garden.plant({
                  title: "Lectio · " + date,
                  body: (
                    "## Leituras do dia\n" +
                    passages
                      .map(
                        (p) =>
                          "- " +
                          p.label +
                          (p.reference && p.reference !== p.label
                            ? " · " + p.reference
                            : ""),
                      )
                      .join("\n") +
                    "\n\n" +
                    journey.notes
                      .map((note, i) => stages[i].name + "\\n" + note)
                      .join("\\n\\n")
                  ).slice(0, 20000),
                  tags: ["fé", "lectio"],
                });
                setExported(true);
              } catch {
                setError("Não foi possível guardar a jornada.");
              } finally {
                setExporting(false);
              }
            }}
          >
            {exported ? "Guardado na timeline" : "Guardar na timeline"}
          </Button>
        </div>
      )}
    </section>
  );
}
