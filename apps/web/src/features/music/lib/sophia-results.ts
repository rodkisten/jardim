import type { LocalListening } from '../../../utils/music-insights-local';
import type { QueryPlan } from './sophia-plan';
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
export function evaluateSophia(rows: readonly LocalListening[], plan: QueryPlan | null, approved: boolean, limit: number) {
    const groups = new Map<string, { name: string; count: number }>();
    let matched = 0,
      unknown = 0;
    const seen = new Set<string>();
    if (plan?.supported && approved) {
      for (const row of rows) {
        if (row.source === 'reference' || seen.has(row.id)) continue;
        seen.add(row.id);
        if (
          (plan.artist && !normalize(row.artist).includes(normalize(plan.artist))) ||
          (plan.track && !normalize(row.title).includes(normalize(plan.track)))
        )
          continue;
        const filters = [
          ['mood', plan.mood],
          ['weather', plan.weather],
          ['season', plan.season],
          ['moonSign', plan.moonSign],
        ] as const;
        if (
          ((plan.from || plan.to) && row.timeBasis === 'utc' && !row.timezone) ||
          (plan.maxBpm !== null && row.bpm === undefined) ||
          filters.some(([key, value]) => value && !row.context?.[key])
        ) {
          unknown++;
          continue;
        }
        if (
          (plan.from && row.localDate < plan.from) ||
          (plan.to && row.localDate > plan.to) ||
          (plan.maxBpm !== null && (row.bpm ?? Infinity) > plan.maxBpm) ||
          filters.some(
            ([key, value]) => value && normalize(row.context?.[key] ?? '') !== normalize(value),
          )
        )
          continue;
        matched++;
        const key =
          plan.group === 'artist' ? JSON.stringify([...row.artistIds].sort()) : row.trackId;
        const name = plan.group === 'artist' ? row.artist : row.title + ' · ' + row.artist;
        groups.set(key, { name, count: (groups.get(key)?.count ?? 0) + 1 });
      }
    }
    return {
      matched,
      unknown,
      ranked: [...groups.entries()]
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, limit),
    };
}
