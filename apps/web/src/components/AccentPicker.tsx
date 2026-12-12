import { Button } from "@rodkisten/girassol/react";
import { Check } from "lucide-react";
import { defaultAccent, useAccent } from "../hooks/useAccent";

const presets = [
  ["Girassol", defaultAccent],
  ["Lavanda", "#a78bfa"],
  ["Sálvia", "#86b99a"],
  ["Oceano", "#72b5e8"],
  ["Rosa", "#e9a2bc"],
  ["Terracota", "#df967b"],
];
export function AccentPicker() {
  const { accent, setAccent } = useAccent();
  return (
    <section className="space-y-4 border-t border-border pt-4">
      <div>
        <h3 className="font-medium">Cor do Jardim</h3>
        <p className="text-sm text-muted-foreground">
          Personalize os destaques sem alterar as cores próprias das seções.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {presets.map(([name, color]) => (
          <button
            key={name}
            type="button"
            aria-pressed={accent === color}
            onClick={() => setAccent(color)}
            className="flex flex-col items-center gap-2 rounded-xl border border-border p-3"
          >
            <span
              className="grid size-9 place-items-center rounded-full"
              style={{ backgroundColor: color, color: "#171717" }}
            >
              {accent === color && <Check className="size-5" />}
            </span>
            <span className="text-xs">{name}</span>
          </button>
        ))}
      </div>
      <label className="flex items-center justify-between gap-3 text-sm">
        Cor personalizada
        <input
          type="color"
          value={accent}
          onChange={(event) => setAccent(event.target.value)}
          className="h-10 w-16 rounded-md border border-border bg-card"
        />
      </label>
      <div
        className="rounded-xl border p-4"
        style={{
          background: "var(--jardim-brand-soft)",
          borderColor: "var(--jardim-brand-border)",
        }}
      >
        <p className="mb-3 text-sm">Prévia da sua identidade</p>
        <Button
          type="button"
          onClick={() => setAccent(defaultAccent)}
          variant="outline"
        >
          Restaurar girassol
        </Button>
      </div>
    </section>
  );
}
