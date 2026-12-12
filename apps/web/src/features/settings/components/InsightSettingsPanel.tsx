import { LayoutSortable, LayoutItem } from "../../../components/LayoutSortable";
import { Button, Card, CardContent, Input } from "@rodkisten/girassol/react";
import {
  useInsightSettings,
  updateInsights,
  resetInsights,
  exportInsightSettings,
  importInsightSettings,
} from "../../../hooks/useInsightSettings";
import { useState } from "react";
const labels = {
  metadata: "Identificação musical",
  atlas: "Atlas",
  atmosphere: "Atmosfera",
  helios: "Hélios",
  sophia: "Sophia Studio",
  discoveries: "Descobertas",
  constellations: "Constelações",
  chronos: "Chronos",
  harmonia: "Harmonia",
  explorer: "Explorer",
};
export function InsightSettingsPanel() {
  const settings = useInsightSettings();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<unknown>(null);
  function move(index: number, delta: number) {
    const order = [...settings.order];
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    change({ ...settings, order });
  }
  function change(next: typeof settings) {
    try {
      updateInsights(next);
      setError("");
    } catch {
      setError("Não foi possível salvar a preferência.");
    }
  }
  return (
    <Card>
      <CardContent className="space-y-3">
        <h2 className="font-semibold">Jardim Insights</h2>
        <p className="text-xs text-muted-foreground">
          Escolha as ferramentas visíveis. Desativar não exclui dados.
          Consentimentos externos continuam separados.
        </p>
        <LayoutSortable
          order={settings.order}
          onChange={(order) => change({ ...settings, order })}
        >
          {settings.order.map((id, index) => (
            <LayoutItem key={id} id={id} label={labels[id]}>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={"Subir " + labels[id]}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={"Descer " + labels[id]}
                  disabled={index === settings.order.length - 1}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </Button>
                <label
                  key={id}
                  className="flex flex-1 items-center justify-between gap-2 text-sm"
                >
                  {labels[id]}
                  <input
                    type="checkbox"
                    checked={settings.sections[id]}
                    onChange={(e) =>
                      change({
                        ...settings,
                        sections: {
                          ...settings.sections,
                          [id]: e.target.checked,
                        },
                      })
                    }
                  />
                </label>
              </div>
            </LayoutItem>
          ))}
        </LayoutSortable>
        <label className="block text-sm">
          Densidade
          <select
            className="block w-full rounded-lg border border-border bg-background p-2 text-base"
            value={settings.density}
            onChange={(e) =>
              change({
                ...settings,
                density:
                  e.target.value === "compact" ? "compact" : "comfortable",
              })
            }
          >
            <option value="comfortable">Confortável</option>
            <option value="compact">Compacta</option>
          </select>
        </label>
        <label className="block text-sm">
          Registros recentes
          <Input
            type="number"
            min={5}
            max={500}
            value={settings.historyLimit}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isInteger(n) && n >= 5 && n <= 500)
                change({ ...settings, historyLimit: n });
            }}
          />
        </label>
        <label className="block text-sm">
          Hemisfério padrão
          <select
            className="block w-full rounded-lg border border-border bg-background p-2 text-base"
            value={settings.hemisphere}
            onChange={(e) =>
              change({
                ...settings,
                hemisphere: e.target.value as typeof settings.hemisphere,
              })
            }
          >
            <option value="">Desconhecido</option>
            <option value="south">Sul</option>
            <option value="north">Norte</option>
          </select>
        </label>
        <details className="space-y-2">
          <summary className="font-medium">Parâmetros analíticos</summary>
          {(
            [
              ["moodHours", "Janela de humor (horas)", 3, 1, 24, 1],
              ["entityMin", "Escutas da entidade", 10, 5, 100, 1],
              ["baselineMin", "Escutas externas", 30, 10, 500, 1],
              ["contextMin", "Ocorrências por grupo", 5, 3, 100, 1],
              ["liftMin", "Razão mínima", 1.5, 1, 5, 0.1],
              ["differenceMin", "Diferença mínima (p.p.)", 10, 1, 100, 1],
              ["nodeMin", "Escutas por música", 5, 3, 100, 1],
              ["sharedMin", "Dimensões compartilhadas", 2, 1, 4, 1],
              ["similarityMin", "Similaridade mínima (%)", 65, 0, 100, 1],
              ["neighborLimit", "Vizinhas", 8, 1, 20, 1],
            ] as const
          ).map(([key, label, _default, min, max, step]) => (
            <label key={key} className="block text-sm">
              {label}
              <Input
                type="number"
                min={min}
                max={max}
                step={step}
                value={settings[key]}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (
                    e.target.value &&
                    Number.isFinite(n) &&
                    n >= min &&
                    n <= max &&
                    (step !== 1 || Number.isInteger(n))
                  )
                    change({ ...settings, [key]: n });
                }}
              />
            </label>
          ))}
        </details>
        <details className="space-y-2">
          <summary className="font-medium">
            Contexto e inteligência artificial
          </summary>
          <label className="block text-sm">
            Fuso padrão Chronos
            <Input
              key={settings.chronosZone}
              defaultValue={settings.chronosZone}
              placeholder="America/Sao_Paulo"
              onBlur={(e) =>
                change({ ...settings, chronosZone: e.target.value.trim() })
              }
            />
          </label>
          <label className="flex gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.sophiaAI}
              onChange={(e) =>
                change({ ...settings, sophiaAI: e.target.checked })
              }
            />
            Permitir interpretação por IA (consentimento por consulta)
          </label>
          <label className="block text-sm">
            Modelo Sophia
            <select
              className="block w-full rounded-lg border border-border bg-background p-2 text-base"
              value={settings.sophiaModel}
              onChange={(e) =>
                change({
                  ...settings,
                  sophiaModel: e.target.value === "fast" ? "fast" : "advanced",
                })
              }
            >
              <option value="advanced">Avançado</option>
              <option value="fast">Rápido</option>
            </select>
          </label>
          {(
            [
              ["slowBpm", "BPM de música lenta", 500],
              ["sophiaLimit", "Resultados Sophia", 100],
            ] as const
          ).map(([key, label, max]) => (
            <label key={key} className="block text-sm">
              {label}
              <Input
                key={settings[key]}
                type="number"
                min={1}
                max={max}
                defaultValue={settings[key]}
                onBlur={(e) =>
                  change({ ...settings, [key]: Number(e.target.value) })
                }
              />
            </label>
          ))}
          <p className="text-sm font-medium">Limites solares (graus)</p>
          <p className="text-xs text-muted-foreground">
            Quatro limites crescentes, de noite até dia. Ajuste e saia do campo
            para salvar.
          </p>
          {settings.solar.map((value, i) => (
            <label key={i} className="block text-sm">
              {
                [
                  "Noite / crepúsculo",
                  "Crepúsculo / azul",
                  "Azul / dourada",
                  "Dourada / dia",
                ][i]
              }
              <Input
                key={value}
                type="number"
                min={-90}
                max={90}
                defaultValue={value}
                onBlur={(e) => {
                  const solar = [...settings.solar] as typeof settings.solar;
                  solar[i] = Number(e.target.value);
                  change({ ...settings, solar });
                }}
              />
            </label>
          ))}
        </details>
        <details className="space-y-2">
          <summary className="font-medium">Backup de preferências</summary>
          <p className="text-xs text-muted-foreground">
            Somente configurações do Insights, sem histórico, locais, consultas
            salvas ou consentimentos.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([exportInsightSettings()], {
                  type: "application/json",
                }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = "jardim-insights-settings.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Exportar
          </Button>
          <label className="block text-sm">
            Importar
            <input
              type="file"
              accept=".json,application/json"
              className="block w-full text-xs"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                setPending(null);
                if (!file) return;
                try {
                  if (file.size > 65536) throw Error();
                  setPending(JSON.parse(await file.text()));
                  setError("");
                } catch {
                  setError("Arquivo inválido.");
                }
              }}
            />
          </label>
          {pending !== null && (
            <div className="space-y-2">
              <p className="text-xs">
                Substituir preferências atuais pelo arquivo?
              </p>
              <Button
                type="button"
                onClick={() => {
                  try {
                    importInsightSettings(pending);
                    setPending(null);
                    setError("");
                  } catch {
                    setError("Backup incompatível.");
                  }
                }}
              >
                Confirmar importação
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setPending(null)}
              >
                Cancelar
              </Button>
            </div>
          )}
        </details>
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            try {
              resetInsights();
              setError("");
            } catch {
              setError("Falha ao restaurar.");
            }
          }}
        >
          Restaurar padrões
        </Button>
        {error && <p role="alert">{error}</p>}
      </CardContent>
    </Card>
  );
}
