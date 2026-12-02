import type { Memory } from '@rodkisten/jardim-contracts';
import { timelineSummary } from '../../../utils/timeline-presentation';
export function TimelineDaySummary({ memories }: { memories: Memory[] }) {
  return (
            <div className="flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {Object.entries(timelineSummary(memories))
                .filter(([, count]) => count > 0)
                .map(([kind, count]) => (
                  <span key={kind}>
                    {count}{' '}
                    {
                      (
                        {
                          music: 'música',
                          video: 'vídeo',
                          media: 'memória com mídia',
                          reflection: 'reflexão',
                          note: 'nota',
                        } as Record<string, string>
                      )[kind]
                    }
                    {count > 1 ? 's' : ''}
                  </span>
                ))}
            </div>
  );
}
