import { useSearch } from "@tanstack/react-router";
import { Button } from "@rodkisten/girassol/react";
import { ArrowLeft } from "lucide-react";
import { useFaithPage } from "../hooks/useFaithPage";
import { faithDestinations } from "../lib/destinations";
import { FaithHome } from "../components/FaithHome";
import { FaithPanels } from "../components/FaithPanels";
export function Faith() { return <FaithContent />; }
export function FaithContent({ header }: { header?: import("react").ReactNode }) {
  const state = useFaithPage();
  const { view, open, query, rosary } = state;
  const work = useSearch({ from: "/faith", select: (search) => search.work });
  const readingBook = view === "library" && Boolean(work);
  if (readingBook) return <FaithPanels state={state} />;
  const destinations = faithDestinations(rosary);
  return (
    <section className="mx-auto min-w-0 max-w-2xl space-y-6 pb-8">
      {view === "home" ? (
        <FaithHome state={state} header={header} />
      ) : (
        <>
          <header className="flex items-center gap-3">
            <Button
              variant="ghost"
              aria-label="Voltar ao Santuário"
              onClick={() => open("home")}
            >
              <ArrowLeft className="size-5" />
            </Button>
            <h1 className="jardim-editorial text-2xl">
              {destinations.find((item) => item.id === view)?.title}
            </h1>
          </header>
          <FaithPanels state={state} />
        </>
      )}
      {query.isFetching && (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando liturgia…
        </p>
      )}
      {query.isError && (
        <Button variant="outline" onClick={() => void query.refetch()}>
          Tentar carregar novamente
        </Button>
      )}
    </section>
  );
}
