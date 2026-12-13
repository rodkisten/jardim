import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

const Player = lazy(() => import("./GardenTweetVideo"));

export type TweetMedia = {
  type: "photo" | "video" | "gif";
  url: string;
  poster?: string;
  width?: number;
  height?: number;
  alt?: string;
};

export function mediaRatio(item: TweetMedia) {
  const ratio = item.width && item.height ? item.width / item.height : 16 / 9;
  return Math.max(3 / 4, Math.min(2, ratio));
}

function TweetGif({ item }: { item: TweetMedia }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const applyPreference = () => {
      if (preference.matches) element.pause();
      else void element.play().catch(() => undefined);
    };
    applyPreference();
    preference.addEventListener("change", applyPreference);
    return () => {
      preference.removeEventListener("change", applyPreference);
      element.pause();
    };
  }, [item.url]);
  return (
    <div className="relative size-full overflow-hidden bg-black">
      <video
        ref={video}
        src={item.url}
        poster={item.poster}
        muted
        loop
        playsInline
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="size-full object-contain"
      />
      <button
        type="button"
        aria-label={playing ? "Pausar GIF" : "Reproduzir GIF"}
        onClick={() => {
          const element = video.current;
          if (!element) return;
          if (element.paused) void element.play().catch(() => undefined);
          else element.pause();
        }}
        className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1.5 text-xs font-medium text-white"
      >
        {playing ? <Pause className="size-3" /> : <Play className="size-3" />}
        GIF
      </button>
    </div>
  );
}

function MediaSlide({ item, active, ratio }: { item: TweetMedia; active: boolean; ratio: number }) {
  if (item.type === "photo") {
    return (
      <a href={item.url} target="_blank" rel="noopener noreferrer" className="block size-full">
        <img
          src={item.url}
          alt={item.alt || "Foto da publicação"}
          referrerPolicy="no-referrer"
          className="size-full object-contain"
        />
      </a>
    );
  }
  const poster = item.poster ? (
    <img src={item.poster} alt="" referrerPolicy="no-referrer" className="size-full object-contain" />
  ) : <div className="size-full bg-muted" />;
  if (!active) return poster;
  if (item.type === "gif") return <TweetGif item={item} />;
  return (
    <Suspense fallback={poster}>
      <Player src={item.url} poster={item.poster} ratio={ratio} />
    </Suspense>
  );
}

export function GardenTweetGallery({ media }: { media: TweetMedia[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = media.length;
  const active = Math.min(index, Math.max(0, count - 1));
  const ratio = count === 1 && media[0] ? mediaRatio(media[0]) : 4 / 3;
  const go = (next: number) => {
    const element = container.current;
    if (!element) return;
    const target = Math.min(count - 1, Math.max(0, next));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollTo({ left: target * element.clientWidth, behavior: reduced ? "instant" : "smooth" });
  };
  if (!count) return null;
  return (
    <section aria-label="Mídia da publicação" className="pointer-events-auto relative min-w-0 overflow-hidden rounded-xl bg-muted">
      <div
        ref={container}
        onScroll={() => {
          const element = container.current;
          if (element?.clientWidth) setIndex(Math.round(element.scrollLeft / element.clientWidth));
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            go(active + (event.key === "ArrowLeft" ? -1 : 1));
          }
        }}
        tabIndex={count > 1 ? 0 : undefined}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {media.map((item, i) => (
          <div
            key={item.url + ":" + i}
            role="group"
            aria-label={`${i + 1} de ${count}`}
            className="w-full shrink-0 snap-center overflow-hidden"
            style={{ aspectRatio: ratio }}
          >
            <MediaSlide item={item} active={active === i} ratio={ratio} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <div className="pointer-events-none absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between">
            <button type="button" disabled={active === 0} onClick={() => go(active - 1)} aria-label="Mídia anterior" className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/60 text-white disabled:invisible">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" disabled={active === count - 1} onClick={() => go(active + 1)} aria-label="Próxima mídia" className="pointer-events-auto grid size-10 place-items-center rounded-full bg-black/60 text-white disabled:invisible">
              <ChevronRight className="size-5" />
            </button>
          </div>
          <div className="flex items-center justify-center gap-1 bg-card py-2">
            {media.map((item, i) => (
              <button
                key={item.url + ":" + i}
                type="button"
                aria-label={`Ir para mídia ${i + 1}`}
                aria-current={active === i ? "true" : undefined}
                onClick={() => go(i)}
                className="grid size-7 place-items-center"
              >
                <span className={`h-1.5 rounded-full transition-all ${active === i ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/40"}`} />
              </button>
            ))}
            <span className="sr-only" aria-live="polite">{active + 1} de {count}</span>
          </div>
          <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-black/60 px-2 py-1 text-xs text-white">{active + 1}/{count}</span>
        </>
      )}
    </section>
  );
}
