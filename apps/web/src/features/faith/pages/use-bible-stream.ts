import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";

export type BibleCursor = { book: string; chapter: number };

type Chapter = { chapter: number };

export function useBibleStream<T>(options: {
  edition: string;
  book: string;
  initialChapter: number;
  chapters: Chapter[];
  adjacent?: BibleCursor[];
  loadCursor?: (cursor: BibleCursor, signal: AbortSignal) => Promise<T[]>;
  enabled: boolean;
  load: (chapter: number, signal: AbortSignal) => Promise<T[]>;
}) {
  const { edition, book, initialChapter, chapters, enabled, load } = options;
  const client = useQueryClient();
  const stream = useInfiniteQuery({
    queryKey: ["bible-stream", edition, book, initialChapter],
    enabled: enabled && Boolean(book && edition && initialChapter),
    initialPageParam: { book, chapter: initialChapter } as BibleCursor,
    queryFn: async ({ pageParam, signal }) => ({
      book: pageParam.book,
      chapter: pageParam.chapter,
      spans: await client.fetchQuery({
        queryKey: ["bible", edition, pageParam.book, String(pageParam.chapter)],
        queryFn: () =>
          options.loadCursor
            ? options.loadCursor(pageParam, signal)
            : load(pageParam.chapter, signal),
        staleTime: 300_000,
      }),
    }),
    getPreviousPageParam: (first) => {
      if (options.adjacent) {
        const index = options.adjacent.findIndex(
          (c) => c.book === first.book && c.chapter === first.chapter,
        );
        return index > 0 ? options.adjacent[index - 1] : undefined;
      }
      const previous = [...chapters]
        .reverse()
        .find((c) => c.chapter < first.chapter);
      return previous
        ? { book: first.book, chapter: previous.chapter }
        : undefined;
    },
    getNextPageParam: (last) => {
      if (options.adjacent) {
        const index = options.adjacent.findIndex(
          (c) => c.book === last.book && c.chapter === last.chapter,
        );
        return index >= 0 ? options.adjacent[index + 1] : undefined;
      }
      const next = chapters.find((c) => c.chapter > last.chapter);
      return next ? { book: last.book, chapter: next.chapter } : undefined;
    },
    staleTime: 300_000,
  });
  return stream;
}
