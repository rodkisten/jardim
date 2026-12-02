import type { CSSProperties } from 'react';
import { LayoutList, Rows3, Grid2X2 } from 'lucide-react';

type Mode = 'editorial' | 'compact' | 'album';
export function TimelineDensity({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
      <div
        role="group"
        aria-label="Visualização"
        style={
          {
            '--timeline-mode': mode === 'editorial' ? 0 : mode === 'compact' ? 1 : 2,
          } as CSSProperties
        }
        className="timeline-modes relative isolate grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
      >
        {(
          [
            { id: 'editorial', label: 'Editorial', Icon: Rows3 },
            { id: 'compact', label: 'Compacta', Icon: LayoutList },
            { id: 'album', label: 'Álbum', Icon: Grid2X2 },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => onChange(id)}
            className={`timeline-mode relative z-10 flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium ${mode === id ? 'text-foreground' : 'text-muted-foreground'}`}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>
  );
}
