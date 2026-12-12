import { useEffect, useState } from "react";
import { persistCover, type CoverWork } from "./alexandria-cover";

export function AlexandriaCover({ work }: { work: CoverWork }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | undefined;
    void persistCover(work)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [work]);
  return src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="aspect-[3/4] w-full object-cover"
    />
  ) : (
    <div className="flex aspect-[3/4] flex-col justify-between border-b border-border bg-gradient-to-br from-zinc-800 via-zinc-950 to-stone-800 p-4 text-stone-100">
      <span className="text-[10px] uppercase tracking-widest text-stone-300">
        {work.category}
      </span>
      <div className="border-y border-stone-500/50 py-4 text-center font-serif text-lg leading-tight">
        {work.title}
      </div>
      <span className="text-xs text-stone-300">{work.author}</span>
    </div>
  );
}
