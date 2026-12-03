import { Button } from '@rodkisten/girassol/react';
import { moods, colors, type MoodEntry } from '../../../utils/mood-db';
import type { useMoodCalendar } from '../hooks/useMoodCalendar';
export function MoodCalendar({ entries, state }: { entries: MoodEntry[]; state: ReturnType<typeof useMoodCalendar> }) {
  const { month, selected, setSelected, first, count, offset, move } = state;
  return (
            <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <Button type="button" variant="ghost" onClick={() => move(-1)}>
                  ‹
                </Button>
                <h2 className="jardim-editorial text-xl">
                  {first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                </h2>
                <Button type="button" variant="ghost" onClick={() => move(1)}>
                  ›
                </Button>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => (
                  <span key={i} className="text-center text-xs">
                    {d}
                  </span>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <span key={'blank' + i} />
                ))}
                {Array.from({ length: count }, (_, i) => {
                  const day = month + '-' + String(i + 1).padStart(2, '0');
                  const entry = entries.find((e) => e.day === day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={selected === day}
                      aria-label={day + (entry ? ' ' + moods[entry.mood - 1] : ' sem registro')}
                      onClick={() => setSelected(selected === day ? '' : day)}
                      className="aspect-square rounded-lg border text-xs"
                      style={{
                        background: entry ? colors[entry.mood - 1] : undefined,
                        color: entry ? '#252525' : undefined,
                        borderColor: selected === day ? 'currentColor' : 'transparent',
                      }}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">Cor do último registro de cada dia.</p>
            </section>
  );
}
