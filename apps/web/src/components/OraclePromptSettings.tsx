import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { Button, Card, CardContent } from "@rodkisten/girassol/react";
import {
  promptDB,
  oracleTones,
  defaultOraclePreferences,
  oraclePreferences,
  type OracleFeature,
  type OraclePreferences,
} from "../utils/oracle-prompts";
function Editor({ feature }: { feature: OracleFeature }) {
  const stored = useLiveQuery(() => oraclePreferences(feature), [feature]);
  const [form, setForm] = useState<OraclePreferences>(
    defaultOraclePreferences(feature),
  );
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (stored) setForm(stored);
  }, [stored]);
  async function save(value: OraclePreferences) {
    try {
      const next = { ...value, text: value.text.trim() };
      await promptDB.prompts.put(next);
      setForm(next);
      setStatus("Preferências salvas neste dispositivo.");
    } catch {
      setStatus("Não foi possível salvar.");
    }
  }
  return (
    <div className="space-y-4 rounded-xl border border-border p-4">
      <h3 className="font-medium">
        {feature === "astro" ? "Oráculo Astro" : "Faith · Lectio divina"}
      </h3>
      <label className="block text-sm">
        Tom de voz
        <select
          className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base"
          value={form.tone}
          onChange={(e) => {
            setForm({
              ...form,
              tone: e.target.value as OraclePreferences["tone"],
            });
            setStatus("");
          }}
        >
          {oracleTones.map((tone) => (
            <option key={tone.value} value={tone.value}>
              {tone.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Limite máximo de resposta:{" "}
        {form.maxOutputTokens.toLocaleString("pt-BR")} tokens
        <input
          className="mt-2 block w-full accent-primary"
          type="range"
          min="256"
          max="8192"
          step="256"
          value={form.maxOutputTokens}
          onChange={(e) => {
            setForm({ ...form, maxOutputTokens: Number(e.target.value) });
            setStatus("");
          }}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        Aproximadamente{" "}
        {Math.round(form.maxOutputTokens * 0.5).toLocaleString("pt-BR")} a{" "}
        {Math.round(form.maxOutputTokens * 0.7).toLocaleString("pt-BR")}{" "}
        palavras, dependendo do modelo e da formatação.
      </p>
      <label className="block text-sm" htmlFor={"oracle-" + feature}>
        Instruções personalizadas
      </label>
      <textarea
        id={"oracle-" + feature}
        className="min-h-32 w-full rounded-lg border border-border bg-background p-3 text-base"
        maxLength={3000}
        value={form.text}
        onChange={(e) => {
          setForm({ ...form, text: e.target.value });
          setStatus("");
        }}
        placeholder={
          feature === "astro"
            ? "Ex.: conecte meu mapa natal ao céu atual e proponha reflexões práticas."
            : "Ex.: aprofunde o contexto histórico e as conexões com o Catecismo."
        }
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void save(form)}>
          Salvar preferências
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void save(defaultOraclePreferences(feature))}
        >
          Restaurar padrão
        </Button>
      </div>
      <p className="text-xs text-muted-foreground" role="status">
        {status}
      </p>
    </div>
  );
}
export function OraclePromptSettings() {
  return (
    <Card>
      <CardContent className="space-y-4">
        <h2 className="font-semibold">Personalização da IA</h2>
        <p className="text-sm text-muted-foreground">
          Defina o tom, a extensão e as instruções enviadas à IA. As diretrizes
          fundamentais permanecem ativas. Não inclua segredos ou dados pessoais.
        </p>
        <Editor feature="astro" />
        <Editor feature="faith" />
      </CardContent>
    </Card>
  );
}
