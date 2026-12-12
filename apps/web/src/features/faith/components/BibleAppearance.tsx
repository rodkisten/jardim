import { Button } from "@rodkisten/girassol/react";
import { Settings2, Minus, Plus } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../../../components/ui/sheet";
import {
  readerDefaults,
  type ReaderPreferences,
} from "../../../utils/reader-preferences";

export type ReadingAppearance = ReaderPreferences;
export const defaultAppearance = readerDefaults;

const papers = [
  ["system", "Sistema", "var(--background)", "var(--foreground)"],
  ["graphite", "Grafite", "#202124", "#eee"],
  ["sepia", "Sépia", "#e8dcc3", "#493e2d"],
  ["ivory", "Claro", "#faf8f2", "#252525"],
  ["oled", "OLED", "#000", "#eee"],
] as const;

function Segments<T extends string | number>({
  label,
  options,
  value,
  change,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  change: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-medium text-muted-foreground">
        {label}
      </legend>
      <div className="flex gap-1 rounded-xl bg-muted p-1">
        {options.map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => change(key)}
            className="flex-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors aria-pressed:bg-background aria-pressed:shadow-sm"
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function BibleAppearance({
  value,
  onChange,
}: {
  value: ReadingAppearance;
  onChange: (value: ReadingAppearance) => void;
}) {
  const paper = papers.find((p) => p[0] === value.paper) ?? papers[0];
  const size = (delta: number) =>
    onChange({
      ...value,
      size: Math.max(14, Math.min(28, value.size + delta)),
    });
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" aria-label="Aparência da leitura">
          <Settings2 className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] overflow-y-auto rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="p-0 text-left">
          <SheetTitle>Leitura</SheetTitle>
          <SheetDescription>Seu espaço, seu ritmo.</SheetDescription>
        </SheetHeader>
        <div className="mx-auto w-full max-w-md space-y-4">
          <div
            className="rounded-2xl border border-border p-4 transition-colors"
            style={{ background: paper[2], color: paper[3] }}
          >
            <span className="text-[10px] uppercase tracking-widest opacity-60">
              Prévia · Salmo 23
            </span>
            <p
              className="mt-2"
              style={{
                fontSize: value.size,
                lineHeight: value.leading,
                fontFamily:
                  value.font === "sans" ? "system-ui" : "Georgia, serif",
              }}
            >
              O Senhor é meu pastor, nada me falta.
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-1">
            <Button
              variant="ghost"
              aria-label="Diminuir texto"
              disabled={value.size <= 14}
              onClick={() => size(-1)}
            >
              <Minus className="size-4" /> A
            </Button>
            <span className="text-xs tabular-nums text-muted-foreground">
              {value.size} px
            </span>
            <Button
              variant="ghost"
              aria-label="Aumentar texto"
              disabled={value.size >= 28}
              onClick={() => size(1)}
            >
              A <Plus className="size-4" />
            </Button>
          </div>
          <Segments
            label="Tipografia"
            options={
              [
                ["editorial", "Serifada"],
                ["sans", "Sem serifa"],
              ] as const
            }
            value={value.font}
            change={(font) => onChange({ ...value, font })}
          />
          <Segments
            label="Espaçamento"
            options={
              [
                [1.4, "Compacto"],
                [1.7, "Normal"],
                [1.9, "Amplo"],
              ] as const
            }
            value={value.leading}
            change={(leading) => onChange({ ...value, leading })}
          />
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-muted-foreground">
              Papel
            </legend>
            <div className="grid grid-cols-5 gap-2">
              {papers.map(([key, label, bg, fg]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={value.paper === key}
                  onClick={() => onChange({ ...value, paper: key })}
                  className="grid justify-items-center gap-1 text-[10px]"
                >
                  <span
                    className="grid aspect-square w-full place-items-center rounded-xl border border-border font-serif text-xl transition-all"
                    style={{
                      background: bg,
                      color: fg,
                      outline:
                        value.paper === key
                          ? "2px solid var(--foreground)"
                          : "none",
                      outlineOffset: 2,
                    }}
                  >
                    Aa
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <Segments
            label="Diagramação"
            options={
              [
                ["verses", "Versículos"],
                ["continuous", "Texto corrido"],
              ] as const
            }
            value={value.layout ?? "verses"}
            change={(layout) => onChange({ ...value, layout })}
          />
          <Segments
            label="Navegação"
            options={
              [
                ["chapter", "Por capítulo"],
                ["infinite", "Infinita"],
              ] as const
            }
            value={value.navigation ?? "chapter"}
            change={(navigation) => onChange({ ...value, navigation })}
          />
          <Button
            variant="ghost"
            className="w-full text-xs text-muted-foreground"
            onClick={() => onChange(defaultAppearance)}
          >
            Restaurar padrão
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
