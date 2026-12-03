import { Button } from '@rodkisten/girassol/react';
import { moods, colors } from '../../../utils/mood-db';
import { emojis, options } from '../lib/constants';
import type { useMoodEditor } from '../hooks/useMoodEditor';
export function MoodCheckin({ state }: { state: ReturnType<typeof useMoodEditor> }) {
  const { mood, setMood, energy, setEnergy, anxiety, setAnxiety, sleep, setSleep, feelings, setFeelings, note, setNote, custom, setCustom, editing, message, busy, reset, save } = state;
  return (
            <section className="space-y-4 rounded-2xl border border-border bg-card p-4">
              <h2 className="jardim-editorial text-xl">
                {editing ? 'Editar registro' : 'Novo check-in'}
              </h2>
              <div className="grid grid-cols-5 gap-1">
                {moods.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={mood === i + 1}
                    onClick={() => setMood(i + 1)}
                    className="flex flex-col items-center rounded-xl border p-2"
                    style={{ borderColor: mood === i + 1 ? colors[i] : 'transparent' }}
                  >
                    <span className="text-2xl">{emojis[i]}</span>
                    <span className="text-[10px]">{label}</span>
                  </button>
                ))}
              </div>
              {[
                { label: 'Energia', value: energy, set: setEnergy },
                { label: 'Ansiedade', value: anxiety, set: setAnxiety },
              ].map((f) => (
                <label key={f.label} className="block text-sm">
                  {f.label}: {f.value}/5
                  <input
                    className="block w-full accent-primary"
                    type="range"
                    min={1}
                    max={5}
                    value={f.value}
                    onChange={(e) => f.set(Number(e.target.value))}
                  />
                </label>
              ))}
              <label className="block text-sm">
                Sono (horas, opcional)
                <input
                  className="block w-full rounded-lg border border-border bg-background p-2 text-base"
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  value={sleep}
                  onChange={(e) => setSleep(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {[...new Set([...options, ...feelings])].map((f) => (
                  <button
                    type="button"
                    key={f}
                    aria-pressed={feelings.includes(f)}
                    className={
                      'rounded-full border px-3 py-2 text-xs ' +
                      (feelings.includes(f)
                        ? 'bg-primary text-primary-foreground'
                        : 'border-border')
                    }
                    onClick={() =>
                      setFeelings((old) =>
                        old.includes(f) ? old.filter((x) => x !== f) : [...old, f],
                      )
                    }
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded-lg border border-border bg-background p-2 text-base"
                  placeholder="Outro sentimento"
                  maxLength={40}
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (custom.trim()) setFeelings((old) => [...new Set([...old, custom.trim()])]);
                    setCustom('');
                  }}
                >
                  Adicionar
                </Button>
              </div>
              <textarea
                className="w-full rounded-lg border border-border bg-background p-3 text-base"
                rows={3}
                maxLength={4000}
                placeholder="O que aconteceu hoje?"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <Button
                type="button"
                className="w-full"
                disabled={
                  busy ||
                  (sleep !== '' &&
                    (!Number.isFinite(Number(sleep)) || Number(sleep) < 0 || Number(sleep) > 24))
                }
                onClick={() => void save()}
              >
                Guardar momento
              </Button>
              {editing && (
                <Button type="button" variant="outline" onClick={reset}>
                  Cancelar edição
                </Button>
              )}
              <p role="status" className="text-xs">
                {message}
              </p>
              <p className="text-xs text-muted-foreground">
                Somente neste navegador. Não sincronizado nem criptografado pelo Jardim. Limpar os
                dados do navegador pode apagar registros.
              </p>
            </section>
  );
}
