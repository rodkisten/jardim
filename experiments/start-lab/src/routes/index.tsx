import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import { Counter } from "../counter";
const getReading = createServerFn({ method: "GET" }).handler(async () => {
  const Reading = await renderServerComponent(<article><h2>Alexandria via TanStack Start</h2><p>Leitura sintética renderizada no servidor.</p></article>);
  return { Reading };
});
export const Route = createFileRoute("/")({
  loader: () => getReading(),
  component: Home,
});
function Home() {
  const { Reading } = Route.useLoaderData();
  return <main><h1>Garden Start Lab</h1>{Reading}<Counter /></main>;
}
