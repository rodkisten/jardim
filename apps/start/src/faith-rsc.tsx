import { BrowserIsland } from "../../web/src/app/BrowserIsland";
import { createClientOnlyFn, createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import { useQuery } from "@tanstack/react-query";
import { ReadingSourceContext } from "../../web/src/features/faith/components/scriptorium-source-context";
import { useBackendCapability } from "./backend-capability";
import { selectSourceMode } from "./source-policy";
import {
  fetchReadingUnits,
  fetchReadingStats,
} from "../../web/src/features/faith/components/scriptorium-source";
import { startReadingSource } from "./reading-source";
import { lazy, Suspense } from "react";
import { GardenPageHeader } from "@rodkisten/girassol/react";

const Faith = lazy(createClientOnlyFn(() =>
  import("../../web/src/features/faith/pages/Faith").then((m) => ({
    default: m.FaithContent,
  }))));
const getFaithHeader = createServerFn({ method: "GET" }).handler(async () => {
  const Header = await renderServerComponent(
    <GardenPageHeader
      title="Santuário"
      category="Fé e contemplação"
      description="Um espaço para cultivar a vida espiritual."
    />,
  );
  return { Header };
});

const browserSource = { units: fetchReadingUnits, stats: fetchReadingStats };
const lockedSource: typeof browserSource = {
  units: async () => { throw new Error("Sessão de leitura indisponível"); },
  stats: async () => { throw new Error("Sessão de leitura indisponível"); },
};

function FaithRscClient() {
  const capability = useBackendCapability();
  // Public presentation only. Personal readings and preferences remain local-first.
  const query = useQuery({
    queryKey: ["rsc", "faith-header"],
    queryFn: () => getFaithHeader(),
    staleTime: Infinity,
    retry: false,
  });
  const mode = selectSourceMode(capability);
  if (mode === "pending") return <EditorialFallback />;
  return (
    <Suspense fallback={<EditorialFallback />}>
      <ReadingSourceContext.Provider
        value={mode === "service" ? startReadingSource : mode === "browser" ? browserSource : lockedSource}
      >
        <Faith header={query.data?.Header} />
      </ReadingSourceContext.Provider>
    </Suspense>
  );
}

export function FaithRsc() {
  return (
    <BrowserIsland
      fallback={<EditorialFallback />}
    >
      <FaithRscClient />
    </BrowserIsland>
  );
}

function EditorialFallback() {
  return (<section aria-busy="true" className="mx-auto max-w-3xl space-y-4">
          <GardenPageHeader
            title="Santuário"
            category="Fé e contemplação"
            description="Um espaço para cultivar a vida espiritual."
          />
          <div className="h-40 rounded-2xl bg-muted motion-safe:animate-pulse" />
          <div className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />
        </section>);
}
