import { useEffect, useState } from "react";
import { getSaintArtwork } from "../../../utils/faith-cache";

export function SaintArtwork({
  date,
  index,
  original,
  alt,
  className,
}: {
  date: string;
  index: number;
  original: string;
  alt: string;
  className: string;
}) {
  const [source, setSource] = useState<{ original: string; url: string }>();
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void getSaintArtwork(date, index, original, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSource({ original, url: objectUrl });
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [date, index, original]);
  return source?.original === original ? (
    <img src={source.url} alt={alt} className={className} />
  ) : (
    <p className="text-xs text-muted-foreground">
      Imagem indisponível neste dispositivo.
    </p>
  );
}
