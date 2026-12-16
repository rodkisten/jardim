import { BrowserIsland } from "../../web/src/app/BrowserIsland";
import { createClientOnlyFn, createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { GardenPageHeader } from "@rodkisten/girassol/react";
const Acervo = lazy(createClientOnlyFn(() =>
  import("../../web/src/features/acervo/pages/Acervo").then((m) => ({
    default: m.AcervoContent,
  }))));
const getHeader = createServerFn({ method: "GET" }).handler(async () => ({
  Header: await renderServerComponent(
    <GardenPageHeader
      title="Acervo"
      category="Cultura e descobertas"
      description="Uma coleção daquilo que despertou sua curiosidade."
    />,
  ),
}));
function AcervoRscClient() {
  const query = useQuery({
    queryKey: ["rsc", "acervo-header"],
    queryFn: () => getHeader(),
    staleTime: Infinity,
    retry: false,
  });
  return (
    <Suspense fallback={<EditorialFallback />}>
      <Acervo header={query.data?.Header} />
    </Suspense>
  );
}

export function AcervoRsc() {
  return (
    <BrowserIsland
      fallback={<EditorialFallback />}
    >
      <AcervoRscClient />
    </BrowserIsland>
  );
}

function EditorialFallback() {
  return (<section aria-busy="true" className="mx-auto max-w-3xl space-y-4">
          <GardenPageHeader
            title="Acervo"
            category="Cultura e descobertas"
            description="Uma coleção daquilo que despertou sua curiosidade."
          />
          <div className="h-40 rounded-2xl bg-muted motion-safe:animate-pulse" />
          <div className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse" />
        </section>);
}
