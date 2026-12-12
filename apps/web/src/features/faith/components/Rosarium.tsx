import { useEffect, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { Cross, Check } from "lucide-react";
import Dexie, { type Table } from "dexie";
import { rosaryNames } from "../../../utils/faith";

type Rosary = {
  type: string;
  mysteries: readonly string[];
  prayers: Record<string, string>;
};
type Progress = { id: string; index: number };
class RosaryDB extends Dexie {
  progress!: Table<Progress, string>;
  constructor() {
    super("jardim-rosarium");
    this.version(1).stores({ progress: "id" });
  }
}
const store = new RosaryDB();
const names: Record<string, string> = {
  signOfCross: "Sinal da cruz",
  creed: "Creio",
  ourFather: "Pai-nosso",
  hailMary: "Ave Maria",
  gloryBe: "Glória ao Pai",
  fatima: "Oração de Fátima",
  hailHolyQueen: "Salve Rainha",
};
export function Rosarium({ date, rosary }: { date: string; rosary: Rosary }) {
  const id = date + ":" + rosary.type;
  const sequence = [
    ...[
      "signOfCross",
      "creed",
      "ourFather",
      "hailMary",
      "hailMary",
      "hailMary",
      "gloryBe",
    ].map((prayer) => ({ prayer, mystery: -1, bead: 0 })),
    ...rosary.mysteries.flatMap((_, mystery) => [
      { prayer: "ourFather", mystery, bead: 0 },
      ...Array.from({ length: 10 }, (_, i) => ({
        prayer: "hailMary",
        mystery,
        bead: i + 1,
      })),
      { prayer: "gloryBe", mystery, bead: 10 },
      { prayer: "fatima", mystery, bead: 10 },
    ]),
    ...["hailHolyQueen", "signOfCross"].map((prayer) => ({
      prayer,
      mystery: -1,
      bead: 0,
    })),
  ];
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void store.progress
      .get(id)
      .then((value) => {
        if (!active) return;
        setIndex(Math.max(0, Math.min(sequence.length, value?.index ?? 0)));
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        setError("Progresso local indisponível.");
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [id, sequence.length]);
  async function move(next: number) {
    setIndex(next);
    try {
      await store.progress.put({ id, index: next });
      setError("");
    } catch {
      setError("Não foi possível salvar o progresso.");
    }
  }
  const current = sequence[index];
  return (
    <section className="space-y-6">
      <header className="space-y-2 text-center">
        <p className="jardim-eyebrow">
          Mistérios {rosaryNames[rosary.type] || rosary.type}
        </p>
        <h2 className="jardim-editorial text-3xl">
          {!current
            ? "Oração concluída"
            : current.mystery < 0
              ? "Em oração"
              : rosary.mysteries[current.mystery]}
        </h2>
        <progress
          className="h-1 w-full accent-primary"
          value={index}
          max={sequence.length}
        />
      </header>
      {current ? (
        <>
          <div className="relative mx-auto aspect-square w-full max-w-64">
            <svg viewBox="0 0 240 240" className="size-full" aria-hidden="true">
              <circle
                cx="120"
                cy="120"
                r="94"
                fill="none"
                stroke="currentColor"
                opacity=".15"
              />
              {Array.from({ length: 10 }, (_, i) => (
                <circle
                  key={i}
                  cx={120 + 94 * Math.cos((i * Math.PI) / 5 - Math.PI / 2)}
                  cy={120 + 94 * Math.sin((i * Math.PI) / 5 - Math.PI / 2)}
                  r={current.bead === i + 1 ? 10 : 7}
                  fill="currentColor"
                  className={
                    i < current.bead
                      ? "text-primary"
                      : "text-muted-foreground opacity-30"
                  }
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
              <Cross className="size-7 text-primary" />
              <span className="jardim-editorial text-3xl tabular-nums">
                {current.bead}/10
              </span>
              <span className="text-xs text-muted-foreground">
                {current.mystery < 0
                  ? "Orações iniciais ou finais"
                  : "Mistério " + (current.mystery + 1)}
              </span>
            </div>
          </div>
          <article className="space-y-3 text-center">
            <h3 className="jardim-editorial text-2xl">
              {names[current.prayer]}
            </h3>
            <p className="whitespace-pre-wrap font-serif text-lg leading-relaxed">
              {rosary.prayers[current.prayer]}
            </p>
          </article>
          <div className="flex gap-3">
            <Button
              variant="outline"
              disabled={!ready || index === 0}
              onClick={() => void move(index - 1)}
            >
              Voltar
            </Button>
            <Button
              className="flex-1"
              disabled={!ready}
              onClick={() => void move(index + 1)}
            >
              Continuar
            </Button>
          </div>
        </>
      ) : (
        <div className="space-y-4 text-center">
          <Check className="mx-auto size-12 text-primary" />
          <Button variant="outline" onClick={() => void move(0)}>
            Rezar novamente
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <details className="border-t border-border pt-4">
        <summary className="cursor-pointer text-sm font-medium">
          Mistérios e orações
        </summary>
        <ol className="my-4 list-decimal space-y-2 pl-5 text-sm">
          {rosary.mysteries.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ol>
        {Object.entries(rosary.prayers).map(([name, prayer]) => (
          <details key={name} className="border-t border-border py-3">
            <summary className="cursor-pointer text-sm">
              {names[name] || name}
            </summary>
            <p className="mt-2 text-sm leading-relaxed">{prayer}</p>
          </details>
        ))}
      </details>
    </section>
  );
}
