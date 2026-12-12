import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { themeDb, contrastRatio } from "./theme-library";
import {
  gardenMarkdownParts,
  removeGardenBlocks,
} from "../../utils/markdown-engine";
import { GardenMarkdown, readTheme, themeSchema } from "./GardenMarkdown";
import type { z } from "zod";
import { Button } from "../../components/ui/button";
import { Palette } from "lucide-react";
import { AtmosphereSwatch } from "./AtmosphereSwatch";
const previewBlocks = [
  {
    version: 1,
    id: "preview-progress",
    type: "progress",
    title: "Progresso",
    value: 75,
    max: 100,
  },
  {
    version: 1,
    id: "preview-chart",
    type: "chart",
    title: "Distribuição",
    variant: "pie",
    data: [
      { label: "A", value: 35 },
      { label: "B", value: 25 },
      { label: "C", value: 20 },
      { label: "D", value: 12 },
      { label: "E", value: 8 },
    ],
  },
  {
    version: 1,
    id: "preview-metric",
    type: "metric",
    title: "Atividades",
    value: 12,
  },
];
const fenceBlock = (value: unknown) =>
  "```garden\n" + JSON.stringify(value) + "\n```";

type Theme = z.infer<typeof themeSchema>;
const presets = [
  { name: "Girassol", primary: "#F5D460", card: "#22211E" },
  { name: "Lavanda", primary: "#BBA1EF", card: "#211D2D" },
  { name: "Floresta", primary: "#80CBA0", card: "#192822" },
  { name: "Oceano", primary: "#80BDF5", card: "#192530" },
  { name: "Rosa", primary: "#E68DA8", card: "#30212A" },
];
const defaults: Theme = {
  type: "theme",
  primary: "#F5D460",
  primaryForeground: "#171717",
  card: "#22211E",
  foreground: "#F5F5F5",
  muted: "#343434",
  mutedForeground: "#BDBDBD",
  border: "#444444",
};

export function GardenThemeStudio({
  source,
  onChange,
}: {
  source: string;
  onChange: (source: string) => void;
}) {
  const saved = useLiveQuery(() => themeDb.palettes.toArray(), [], []);
  const [name, setName] = useState("");
  const [storageError, setStorageError] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Theme>(defaults);
  const existing = useMemo(
    () =>
      gardenMarkdownParts(source).find(
        (part) => part.type === "garden" && readTheme(part.source)?.success,
      ),
    [source],
  );
  const previewSource = useMemo(
    () => [draft, ...previewBlocks].map(fenceBlock).join("\n\n"),
    [draft],
  );
  function begin() {
    const parsed =
      existing?.type === "garden" ? readTheme(existing.source) : undefined;
    setDraft(parsed?.success ? parsed.data : defaults);
    setOpen(true);
  }
  function apply() {
    const fence = "```garden\n" + JSON.stringify(draft, null, 2) + "\n```\n\n";
    onChange(
      fence +
        removeGardenBlocks(
          source,
          (value) => readTheme(value)?.success === true,
        ).trimStart(),
    );
    setOpen(false);
  }
  return (
    <div className="garden-theme-studio border-b border-border/50 p-2 text-sm">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : begin())}
      >
        <Palette className="size-4" />
        Tema da nota
      </Button>
      {open && (
        <div className="space-y-3 p-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {presets.map((preset) => (
              <button
                key={preset.name}
                type="button"
                aria-pressed={draft.primary === preset.primary}
                className="flex min-w-0 flex-col items-start gap-2 rounded-xl border border-border p-2 text-xs aria-pressed:ring-2 aria-pressed:ring-primary"
                onClick={() =>
                  setDraft((old) => ({
                    ...old,
                    primary: preset.primary,
                    card: preset.card,
                    foreground: defaults.foreground,
                    border: defaults.border,
                  }))
                }
              >
                <AtmosphereSwatch
                  theme={{ ...draft, primary: preset.primary }}
                />
                {preset.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(["primary", "primaryForeground"] as const).map((key) => (
              <label
                key={key}
                className="flex items-center justify-between gap-2 text-xs"
              >
                {key === "primary" ? "Cor de destaque" : "Texto sobre destaque"}
                <input
                  type="color"
                  value={draft[key] ?? defaults[key] ?? "#000000"}
                  onChange={(event) =>
                    setDraft((old) => ({ ...old, [key]: event.target.value }))
                  }
                />
              </label>
            ))}
          </div>
          <div className="space-y-3">
            <label className="block text-xs">
              Intensidade da atmosfera · {draft.intensity ?? 12}%
              <input
                className="block w-full"
                style={{ accentColor: draft.primary }}
                type="range"
                min={0}
                max={35}
                value={draft.intensity ?? 12}
                onChange={(event) =>
                  setDraft((old) => ({
                    ...old,
                    intensity: Number(event.target.value),
                  }))
                }
              />
            </label>
            <label className="block text-xs">
              Textura mineral · {draft.grain ?? 4}%
              <input
                className="block w-full"
                style={{ accentColor: draft.primary }}
                type="range"
                min={0}
                max={12}
                value={draft.grain ?? 4}
                onChange={(event) =>
                  setDraft((old) => ({
                    ...old,
                    grain: Number(event.target.value),
                  }))
                }
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {["#80CBA0", "#80BDF5", "#F0B478", "#E68DA8"].map(
              (fallback, index) => (
                <label
                  key={index}
                  className="flex items-center justify-between text-xs"
                >
                  Gráfico {index + 2}
                  <input
                    type="color"
                    value={draft.chart?.[index] ?? fallback}
                    onChange={(event) => {
                      const value = event.target.value;
                      setDraft((old) => ({
                        ...old,
                        chart: ["#80CBA0", "#80BDF5", "#F0B478", "#E68DA8"].map(
                          (color, i) =>
                            i === index ? value : (old.chart?.[i] ?? color),
                        ),
                      }));
                    }}
                  />
                </label>
              ),
            )}
          </div>
          <div className="space-y-1 text-xs" aria-live="polite">
            {(
              [
                ["Botão", draft.primaryForeground, draft.primary],
                ["Texto escuro", "#f0f0f2", "#1b1c20"],
                ["Texto claro", "#18191c", "#fafafa"],
              ] as const
            ).map(([label, fg, bg]) => {
              const ratio = contrastRatio(fg, bg);
              return (
                <p key={label}>
                  {label}: {ratio.toFixed(2)}:1{" "}
                  {ratio >= 4.5 ? "· AA" : "· contraste insuficiente"}
                </p>
              );
            })}
          </div>
          <div className="space-y-2">
            <div className="text-xs font-medium">Minhas paletas</div>
            <div className="flex flex-wrap gap-2">
              {saved.map((item) => (
                <div
                  key={item.name}
                  className="flex rounded-md border border-border"
                >
                  <button
                    type="button"
                    className="px-2 py-1"
                    onClick={() => setDraft(item.theme)}
                  >
                    {item.name}
                  </button>
                  <button
                    type="button"
                    aria-label={"Excluir paleta " + item.name}
                    className="px-2"
                    onClick={() =>
                      void themeDb.palettes
                        .delete(item.name)
                        .catch(() =>
                          setStorageError("Não foi possível excluir."),
                        )
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-base"
                placeholder="Nome da paleta"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <button
                type="button"
                disabled={!name.trim()}
                className="rounded-md border px-2 disabled:opacity-50"
                onClick={() =>
                  void themeDb.palettes
                    .put({ name: name.trim(), theme: draft })
                    .then(() => {
                      setName("");
                      setStorageError("");
                    })
                    .catch(() => setStorageError("Não foi possível salvar."))
                }
              >
                Salvar
              </button>
            </div>
            {storageError && <p role="alert">{storageError}</p>}
          </div>
          <section
            className="garden-theme-preview space-y-2 rounded-2xl border border-border/40 p-3"
            aria-label="Prévia dos componentes"
          >
            <p className="text-xs font-medium text-muted-foreground">
              Prévia ao vivo
            </p>
            <GardenMarkdown source={previewSource} animateTheme />
            <button
              type="button"
              className="min-h-11 rounded-lg border border-border px-3 text-xs"
              onClick={() =>
                setDraft((old) => ({ ...old, intensity: 12, grain: 4 }))
              }
            >
              Restaurar atmosfera padrão
            </button>
          </section>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-md bg-primary px-3 py-2 text-primary-foreground"
              onClick={apply}
            >
              Aplicar tema
            </button>
            <button
              type="button"
              className="rounded-md border border-border px-3 py-2"
              onClick={() => {
                onChange(
                  removeGardenBlocks(
                    source,
                    (value) => readTheme(value)?.success === true,
                  ),
                );
                setOpen(false);
              }}
            >
              Restaurar tema global
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
