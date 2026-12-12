import { Dialog } from "radix-ui";
import { Button } from "../../components/ui/button";
import { GardenProperties } from "./GardenProperties";
import { useState, useRef, type CSSProperties } from "react";
import { GardenWidget } from "./GardenWidget";
import { parseGardenBlock } from "./schema";
import { readTheme, themeStyle } from "./GardenMarkdown";

export function GardenInspector({
  source,
  save,
}: {
  source: string;
  save: (value: string) => void;
}) {
  const trigger = useRef<HTMLSpanElement>(null);
  const [palette, setPalette] = useState<CSSProperties>({});
  const [open, setOpen] = useState(false);
  const [json, setJson] = useState(false);
  const [draft, setDraft] = useState(source);
  const valid = parseGardenBlock(draft).ok || readTheme(draft)?.success;
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(source);
          setJson(false);
          const style = trigger.current
            ? getComputedStyle(trigger.current)
            : null;
          const tokens: Record<string, string> = {};
          for (const key of [
            "primary",
            "primary-foreground",
            "foreground",
            "card",
            "card-foreground",
            "muted",
            "muted-foreground",
            "border",
            "ring",
            "chart-1",
            "chart-2",
            "chart-3",
            "chart-4",
            "chart-5",
          ]) {
            const value =
              style?.getPropertyValue("--garden-" + key).trim() ||
              style?.getPropertyValue("--" + key).trim();
            if (value) {
              tokens["--" + key] = value;
              tokens["--garden-" + key] = value;
            }
          }
          setPalette(tokens as CSSProperties);
        }
        setOpen(next);
      }}
    >
      <span ref={trigger}>
        <Dialog.Trigger asChild>
          <Button type="button" variant="ghost" size="sm">
            Editar componente
          </Button>
        </Dialog.Trigger>
      </span>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[110] bg-black/50" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[111] mx-auto flex max-h-[85dvh] max-w-xl flex-col rounded-t-2xl border border-border bg-background shadow-xl">
          <div className="flex items-center justify-between border-b border-border p-4">
            <Dialog.Title className="text-base font-semibold">
              Propriedades
            </Dialog.Title>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setJson((v) => !v)}
            >
              {json ? "Formulário" : "JSON"}
            </Button>
          </div>
          <Dialog.Description className="sr-only">
            Edite as propriedades do componente.
          </Dialog.Description>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <section aria-label="Prévia ao vivo" className="mb-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Prévia ao vivo
              </p>
              {parseGardenBlock(draft).ok ? (
                <div className="not-prose" style={palette}>
                  <GardenWidget source={draft} />
                </div>
              ) : readTheme(draft)?.success ? (
                (() => {
                  const result = readTheme(draft);
                  return result?.success ? (
                    <div
                      style={themeStyle(result.data)}
                      className="rounded-lg border border-border bg-card p-3 text-foreground"
                    >
                      <span className="text-primary font-semibold">
                        Amostra da paleta
                      </span>
                      <p>Texto do componente</p>
                    </div>
                  ) : null;
                })()
              ) : (
                <p role="status" className="text-xs text-muted-foreground">
                  Corrija as propriedades para atualizar a prévia.
                </p>
              )}
            </section>
            {json || readTheme(source)?.success ? (
              <textarea
                aria-label="JSON do componente"
                className="min-h-48 w-full rounded-md border bg-background p-2 font-mono text-base"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            ) : (
              <GardenProperties source={draft} onChange={setDraft} />
            )}
          </div>
          <div className="flex justify-end gap-2 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Dialog.Close asChild>
              <Button type="button" variant="ghost">
                Cancelar
              </Button>
            </Dialog.Close>
            <Button
              type="button"
              disabled={!valid}
              onClick={() => {
                save(draft);
                setOpen(false);
              }}
            >
              Aplicar
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
