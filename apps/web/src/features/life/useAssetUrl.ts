import { useEffect, useState } from "react";

export function useAssetResource(blob: Blob) {
  const [resource, setResource] = useState<{ blob: Blob; url: string; failed: boolean }>();
  useEffect(() => {
    let url = "";
    let failed = false;
    try { url = URL.createObjectURL(blob); }
    catch { failed = true; }
    const frame = requestAnimationFrame(() => setResource({ blob, url, failed }));
    return () => {
      cancelAnimationFrame(frame);
      if (url) URL.revokeObjectURL(url);
    };
  }, [blob]);
  return resource?.blob === blob ? resource : { url: "", failed: false };
}

export function useAssetUrl(blob: Blob) {
  return useAssetResource(blob).url;
}
