import { useEffect, useRef, useState } from "react";
import { Music, Film } from "lucide-react";
import { loadLink } from "../../utils/link-cache";
import type { CulturalPlay } from "./parsers";

export function CulturalArtwork({ play }: { play: CulturalPlay }) {
  const root = useRef<HTMLSpanElement>(null);
  const [source, setSource] = useState("");
  const match = /^spotify:(track|episode):([A-Za-z0-9]{22})$/.exec(
    play.uri ?? "",
  );
  const href = match
    ? "https://open.spotify.com/" + match[1] + "/" + match[2]
    : "";
  useEffect(() => {
    setSource("");
    if (!href || !root.current) return;
    const controller = new AbortController();
    let objectUrl = "";
    const load = async () => {
      const metadata = await loadLink(href, controller.signal);
      if (controller.signal.aborted || !metadata) return;
      if (metadata.imageAsset && navigator.onLine)
        setSource(metadata.imageAsset + "?preset=preview");
      else if (metadata.image) {
        objectUrl = URL.createObjectURL(metadata.image);
        setSource(objectUrl);
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void load().catch(() => undefined);
        }
      },
      { rootMargin: "100px" },
    );
    observer.observe(root.current);
    return () => {
      observer.disconnect();
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [href]);
  const Icon = play.provider === "spotify" ? Music : Film;
  return (
    <span
      ref={root}
      className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted"
    >
      <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
      {source && (
        <img
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          onError={() => setSource("")}
        />
      )}
    </span>
  );
}
