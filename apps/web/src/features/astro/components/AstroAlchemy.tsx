import { Flame, Droplets, Mountain, Wind, ArrowUpRight } from "lucide-react";
import { elements, modalities } from "../../../utils/astro-context";
import { signs } from "../../../utils/astro-engine";
import type { AtlasTarget } from "./AtlasInterpretation";
import "../astro-alchemy.css";
type Position = { name: string; sign: (typeof signs)[number]; glyph: string };
const icons = [Flame, Mountain, Wind, Droplets];
const descriptions = [
  "Vitalidade e iniciativa",
  "Estrutura e concretude",
  "Ideias e comunicação",
  "Emoção e sensibilidade",
];
const modes = ["Iniciar", "Sustentar", "Adaptar"];
export function AstroAlchemy({
  positions,
  target,
  onChoose,
}: {
  positions: readonly Position[];
  target?: AtlasTarget;
  onChoose: (kind: AtlasTarget["kind"], label: string) => void;
}) {
  const total = positions.length;
  const groups = elements.map((name, i) => ({
    name,
    members: positions.filter((p) => signs.indexOf(p.sign) % 4 === i),
  }));
  return (
    <section className="space-y-3" aria-label="Alquimia do mapa">
      <div>
        <h3 className="jardim-editorial text-xl">Alquimia dos elementos</h3>
        <p className="text-xs text-muted-foreground">
          Distribuição simples dos {total} corpos, sem pesos especiais.
        </p>
      </div>
      <div className="alchemy-spectrum" aria-hidden="true">
        {groups.map((g, i) => (
          <span
            key={g.name}
            data-element={i}
            style={{ flexGrow: g.members.length }}
            hidden={!g.members.length}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {groups.map((g, i) => {
          const Icon = icons[i];
          const percent = total
            ? Math.round((g.members.length / total) * 100)
            : 0;
          return (
            <button
              key={g.name}
              type="button"
              data-element={i}
              className="alchemy-card"
              aria-pressed={
                target?.kind === "element" && target.label === g.name
              }
              onClick={() => onChoose("element", g.name)}
            >
              <span className="flex items-center justify-between">
                <Icon aria-hidden="true" className="alchemy-icon size-5" />
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
              </span>
              <span className="flex items-baseline justify-between gap-1">
                <strong>{g.name}</strong>
                <span className="tabular-nums">{percent}%</span>
              </span>
              <span className="text-xs text-muted-foreground">
                {descriptions[i]}
              </span>
              <span className="alchemy-track" aria-hidden="true">
                <span style={{ width: percent + "%" }} />
              </span>
              <span className="text-xs">
                {g.members.length
                  ? g.members.map((p) => p.glyph + " " + p.name).join(" · ")
                  : "Nenhum corpo"}
              </span>
            </button>
          );
        })}
      </div>
      <h3 className="jardim-editorial text-lg">Modalidades</h3>
      <div className="space-y-2">
        {modalities.map((name, i) => {
          const members = positions.filter(
            (p) => signs.indexOf(p.sign) % 3 === i,
          );
          return (
            <button
              key={name}
              type="button"
              aria-pressed={
                target?.kind === "modality" && target.label === name
              }
              onClick={() => onChoose("modality", name)}
              className="alchemy-mode"
            >
              <span className="flex justify-between gap-2">
                <strong>
                  {name} · {modes[i]}
                </strong>
                <span>
                  {members.length}/{total}
                </span>
              </span>
              <span className="alchemy-track" aria-hidden="true">
                <span
                  style={{
                    width: (total ? (members.length / total) * 100 : 0) + "%",
                  }}
                />
              </span>
              <span className="text-xs text-muted-foreground">
                {members.map((p) => p.name).join(" · ") || "Nenhum corpo"}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
