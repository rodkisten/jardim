import { useEffect, useState } from "react";

export function useAssetUrl(blob: Blob) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return url;
}
