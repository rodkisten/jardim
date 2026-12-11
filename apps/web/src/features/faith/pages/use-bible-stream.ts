import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

export type BibleCursor = { book: string; chapter: number };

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
    initialPageParam: {book, chapter: initialChapter} as BibleCursor,
    queryFn: async ({ pageParam, signal }) => ({
      book: pageParam.book,
      chapter: pageParam.chapter,
      spans: await client.fetchQuery({
        queryKey: ['bible', edition, pageParam.book, String(pageParam.chapter)],
        queryFn: () => load(pageParam.chapter, signal),
        staleTime: 300_000,
      }),
    }),
    getPreviousPageParam: first => {
      const previous = [...chapters].reverse().find(c => c.chapter < first.chapter);
      return previous ? {book:first.book,chapter:previous.chapter} : undefined;
    },
    getNextPageParam: last => {
      const next = chapters.find(c => c.chapter > last.chapter);
      return next ? {book:last.book,chapter:next.chapter} : undefined;
    },
    staleTime: 300_000,
  });
  return stream;
}
