import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Film } from "lucide-react";
import { imdbId, loadTmdb } from "../lib/tmdb-cache";
import { isPreview } from "../../../utils/preview";

export function TmdbCard({ url }: { url: string }) {
  const id = imdbId(url);
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!id || near || !ref.current || isPreview) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [id, near]);
  const query = useQuery({
    queryKey: ["tmdb-imdb", id],
    queryFn: ({ signal }) => loadTmdb(id!, signal),
    enabled: Boolean(id && near && !isPreview),
    networkMode: "always",
    staleTime: 300000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const title = query.data;
  if (!id || isPreview) return null;
  return (
    <div ref={ref}>
      {title && (
        <section className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
          <div className="flex items-start gap-3">
            {title.poster ? (
              <img
                src={title.poster}
                alt=""
                loading="lazy"
                className="aspect-[2/3] w-20 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <div className="grid aspect-[2/3] w-20 shrink-0 place-items-center rounded-lg bg-muted">
                <Film className="size-6 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <h3 className="text-sm font-semibold">{title.title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {title.description}
              </p>
            </div>
          </div>
          {!!title.cast.length && (
            <p className="text-xs text-muted-foreground">
              Elenco: {title.cast.map((person) => person.name).join(", ")}
            </p>
          )}
          <a
            href={"https://www.themoviedb.org/" + title.type + "/" + title.id}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground underline"
          >
            Dados e imagens: TMDB
          </a>
        </section>
      )}
    </div>
  );
}
