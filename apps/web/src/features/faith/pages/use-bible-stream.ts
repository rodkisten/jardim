import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

type Chapter = { chapter: number };

export function useBibleStream<T>(options: {
  edition: string;
  book: string;
  initialChapter: number;
  chapters: Chapter[];
  enabled: boolean;
  load: (chapter: number, signal: AbortSignal) => Promise<T[]>;
}) {
  const { edition, book, initialChapter, chapters, enabled, load } = options;
  const client = useQueryClient();
  const stream = useInfiniteQuery({
    queryKey: ['bible-stream', edition, book, initialChapter],
    enabled: enabled && Boolean(book && edition && initialChapter),
    initialPageParam: initialChapter,
    queryFn: async ({ pageParam, signal }) => ({
      chapter: pageParam,
      spans: await client.fetchQuery({
        queryKey: ['bible', edition, book, String(pageParam)],
        queryFn: () => load(pageParam, signal),
        staleTime: 300_000,
      }),
    }),
    getPreviousPageParam: first => [...chapters].reverse().find(c => c.chapter < first.chapter)?.chapter,
    getNextPageParam: last => chapters.find(c => c.chapter > last.chapter)?.chapter,
    staleTime: 300_000,
  });
  return stream;
}
