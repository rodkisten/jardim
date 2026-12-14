import { useState } from "react";
import { masterControls, masterDefaults, sanitizeMaster, type MasterSettings } from "./voiceMasterSettings";
type Preset = { name: string; settings: MasterSettings };
const storageKey = "jardim.audio.master.presets.v1";
function readPresets(): Preset[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 20).flatMap((item) => item && typeof item.name === "string" ? [{ name: item.name.slice(0, 60), settings: sanitizeMaster(item.settings) }] : []);
  } catch { return []; }
}
export function VoiceMasterControls({ value, onChange }: { value: MasterSettings; onChange: (value: MasterSettings) => void }) {
  const [presets, setPresets] = useState(readPresets);
  const [name, setName] = useState("");
  const [error, setError] = useState(false);
  function save() {
    if (!name.trim()) return;
    const next = [...presets.filter((p) => p.name !== name.trim()), { name: name.trim(), settings: sanitizeMaster(value) }].slice(-20);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); setPresets(next); setName(""); setError(false); } catch { setError(true); }
  }
  return <details className="basis-full rounded-xl border border-border p-3">
    <summary className="cursor-pointer text-sm font-medium">Audio Lab · Masterização Podcast</summary>
    <p className="mt-2 text-xs text-muted-foreground">Ajustes aplicados à próxima gravação. Processamento experimental.</p>
    <div className="mt-3 grid grid-cols-2 gap-3">
      {masterControls.map(([key, label, min, max, step, unit]) => {
        const angle = -130 + 260 * (value[key] - min) / (max - min);
        return <label key={key} className="flex min-w-0 flex-col items-center gap-1 text-xs">
          <svg viewBox="0 0 64 64" className="size-14" aria-hidden="true">
            <circle cx="32" cy="32" r="26" fill="currentColor" opacity=".08" />
            <circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" opacity=".2" />
            <line x1="32" y1="10" x2="32" y2="20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" transform={`rotate(${angle} 32 32)`} />
          </svg>
          <span>{label} · {value[key]} {unit}</span>
          <input className="w-full accent-primary" type="range" min={min} max={max} step={step} value={value[key]} onChange={(e) => onChange({ ...value, [key]: Number(e.target.value) })} />
        </label>;
      })}
    </div>
    <div className="mt-3 flex flex-wrap gap-2 text-xs">
      <button type="button" className="rounded border p-2" onClick={() => onChange({ ...masterDefaults })}>Restaurar padrão</button>
      <select aria-label="Preset salvo" className="rounded border bg-background p-2" value="" onChange={(e) => { const p = presets.find((item) => item.name === e.target.value); if (p) onChange(p.settings); }}>
        <option value="">Carregar preset</option>{presets.map((p) => <option key={p.name}>{p.name}</option>)}
      </select>
      <input aria-label="Nome do preset" className="min-w-0 flex-1 rounded border bg-background p-2" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Meu preset" />
      <button type="button" className="rounded border p-2" disabled={!name.trim()} onClick={save}>Salvar</button>
    </div>
    {error && <p role="alert" className="text-xs">Não foi possível salvar o preset neste dispositivo.</p>}
  </details>;
}
