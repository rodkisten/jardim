import { useEffect, useState, type ComponentType, type ReactNode } from "react";

export function ClientBootstrap({ children }: { children: ReactNode }) {
  const [Runtime, setRuntime] = useState<ComponentType | null>(null);

  useEffect(() => {
    let active = true;

    void import("./browser-runtime")
      .then((module) => {
        if (!active) return;

        module.initializeGardenClient();

        setRuntime(() => module.BrowserRuntime);
      })
      .catch((error: unknown) => {
        console.error("Jardim browser initialization", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      {Runtime && <Runtime />}
      {children}
    </>
  );
}
