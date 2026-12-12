import { useQuery } from "@tanstack/react-query";

type OriginalPage = { url: string; sha256: string; unitCount: number };

export function ScriptoriumOriginalPages({ edition }: { edition: string }) {
  const endpoint =
    "/faith/scriptorium/original-pages?" + new URLSearchParams({ edition });
  const query = useQuery({
    queryKey: ["scriptorium", "original-pages", edition],
    queryFn: async ({ signal }): Promise<OriginalPage[]> => {
      const response = await fetch(endpoint, {
        signal,
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("Originais indisponíveis");
      return (await response.json()).items;
    },
  });
  if (!query.data?.length) return null;
  return (
    <details className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">
        Documentos originais ({query.data.length})
      </summary>
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
        {query.data.map((page, index) => (
          <a
            key={page.sha256 + index}
            href={endpoint + "&sha256=" + page.sha256}
            className="block rounded-lg border border-border p-2 text-sm"
          >
            <span className="block font-medium">
              Capítulo {index + 1} · Baixar HTML
            </span>
            <span className="block break-all text-xs text-muted-foreground">
              {page.url}
            </span>
          </a>
        ))}
      </div>
    </details>
  );
}
