import type { groupMemories } from '../../../utils/timeline';
type Group = ReturnType<typeof groupMemories>[number];
type Mode = 'editorial' | 'compact' | 'album' | undefined;
export function TimelineDayHeader({ group, full, first, mode }: { group: Group; full: Group; first: boolean; mode: Mode }) {
  return (<>
          {first &&
            (mode ? (
              <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/95 py-2 backdrop-blur">
                <time
                  dateTime={group.key}
                  className="jardim-editorial text-4xl leading-none text-primary"
                >
                  {group.key.slice(-2)}
                </time>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-medium">
                    {new Intl.DateTimeFormat('pt-BR', {
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    }).format(new Date(group.key + 'T12:00:00Z'))}
                  </h2>
                  <p className="text-xs capitalize text-muted-foreground">
                    {new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(
                      new Date(group.key + 'T12:00:00Z'),
                    )}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {full.memories.length} {full.memories.length === 1 ? 'memória' : 'memórias'}
                </span>
              </header>
            ) : (
              <h2 className="text-xs font-medium text-muted-foreground">{group.label}</h2>
            ))}
          {!first && mode && (
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 py-1 text-xs text-muted-foreground backdrop-blur">
              <time dateTime={group.key}>
                {new Intl.DateTimeFormat('pt-BR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC',
                }).format(new Date(group.key + 'T12:00:00Z'))}
              </time>
              <span>Continuação</span>
            </header>
          )}
  </>);
}
