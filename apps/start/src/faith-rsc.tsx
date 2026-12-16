import { BrowserIsland } from "../../web/src/app/BrowserIsland";
import { createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import { useQuery } from "@tanstack/react-query";
import { ReadingSourceContext } from "../../web/src/features/faith/components/scriptorium-source-context";
import { getReadingCapability } from "./server/reading-functions";
import {
  fetchReadingUnits,
  fetchReadingStats,
} from "../../web/src/features/faith/components/scriptorium-source";
import { startReadingSource } from "./reading-source";
import { lazy, Suspense } from "react";
import { GardenPageHeader } from "@rodkisten/girassol/react";

const Faith = lazy(() =>
  import("../../web/src/features/faith/pages/Faith").then((m) => ({
    default: m.FaithContent,
  })),
);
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

function FaithRscClient() {
  const capability = useQuery({
    queryKey: ["rsc", "reading-capability"],
    queryFn: () => getReadingCapability(),
    staleTime: 60_000,
    retry: false,
  });
  // Public presentation only. Personal readings and preferences remain local-first.
  const query = useQuery({
    queryKey: ["rsc", "faith-header"],
    queryFn: () => getFaithHeader(),
    staleTime: Infinity,
    retry: false,
  });
  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-muted-foreground">
          Abrindo Santuário…
        </p>
      }
    >
      <ReadingSourceContext.Provider
        value={capability.data?.available ? startReadingSource : browserSource}
      >
        <Faith header={query.data?.Header} />
      </ReadingSourceContext.Provider>
    </Suspense>
  );
}

export function FaithRsc() {
  return (
    <BrowserIsland
      fallback={
        <section aria-busy="true" className="mx-auto max-w-3xl space-y-4">
          <GardenPageHeader
            title="Santuário"
            category="Fé e contemplação"
            description="Um espaço para cultivar a vida espiritual."
          />
          <div className="h-40 rounded-2xl bg-muted motion-safe:animate-pulse" />
          <div className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />
        </section>
      }
    >
      <FaithRscClient />
    </BrowserIsland>
  );
}
