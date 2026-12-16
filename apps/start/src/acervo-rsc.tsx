import { createServerFn } from "@tanstack/react-start"
import { renderServerComponent } from "@tanstack/react-start/rsc"
import { useQuery } from "@tanstack/react-query"
import { lazy, Suspense } from "react"
import { GardenPageHeader } from "@rodkisten/girassol/react"
const Acervo = lazy(() =>
  import("../../web/src/features/acervo/pages/Acervo").then((m) => ({
    default: m.AcervoContent,
  })),
)
const getHeader = createServerFn({ method: "GET" }).handler(async () => ({
  Header: await renderServerComponent(
    <GardenPageHeader
      title="Acervo"
      category="Cultura e descobertas"
      description="Uma coleção daquilo que despertou sua curiosidade."
    />,
  ),
}))
export function AcervoRsc() {
  const query = useQuery({
    queryKey: ["rsc", "acervo-header"],
    queryFn: () => getHeader(),
    staleTime: Infinity,
    retry: false,
  })
  return (
    <Suspense fallback={<p role="status">Abrindo Acervo…</p>}>
      <Acervo header={query.data?.Header} />
    </Suspense>
  )
}
