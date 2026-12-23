import { useEffect, useState } from "react";

type Identity =
  | { status: "pending" }
  | { status: "ready"; digest: string }
  | { status: "unavailable" };

interface Resolution {
  source: string;
  identity: Identity;
}

export function usePierreDiffIdentity(source: string | undefined): Identity {
  const [resolved, setResolved] = useState<Resolution>();

  useEffect(() => {
    if (!source) return;

    let active = true;

    async function resolveIdentity(value: string) {
      try {
        const buffer = await globalThis.crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(value),
        );

        if (!active) return;

        const digest = Array.from(new Uint8Array(buffer), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");

        setResolved({
          source: value,
          identity: { status: "ready", digest },
        });
      } catch {
        if (!active) return;

        setResolved({
          source: value,
          identity: { status: "unavailable" },
        });
      }
    }

    void resolveIdentity(source);

    return () => {
      active = false;
    };
  }, [source]);

  if (!source) {
    return { status: "unavailable" };
  }

  if (resolved?.source !== source) {
    return { status: "pending" };
  }

  return resolved.identity;
}
