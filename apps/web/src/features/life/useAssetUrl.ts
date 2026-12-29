import { useEffect, useState } from "react";

export function useAssetUrl(blob: Blob) {
  const [resource, setResource] = useState<{ blob: Blob; url: string }>();

  useEffect(() => {
    const url = URL.createObjectURL(blob);
    const frame = requestAnimationFrame(() => setResource({ blob, url }));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  return resource?.blob === blob ? resource.url : "";
}
