import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import { GardenReading } from "../garden-reading";
import { Counter } from "../counter";
import { LabShell } from "../lab-shell";
const getReading = createServerFn({ method: "GET" }).handler(async () => {
  const Reading = await renderServerComponent(<GardenReading />);
  return { Reading };
});
export const Route = createFileRoute("/")({ loader: () => getReading(), component: Home });
function Home() {
  const { Reading } = Route.useLoaderData();
  return <LabShell><div className="space-y-2"><h1 className="font-serif text-4xl tracking-tight">Um jardim em transformação.</h1><p className="text-sm text-muted-foreground">Leitura no servidor, interatividade onde importa.</p></div><div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]"><section className="min-w-0">{Reading}</section><aside className="min-w-0"><Counter /></aside></div></LabShell>;
}
