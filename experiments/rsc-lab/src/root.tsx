import { Suspense } from "react";
import { Counter } from "./counter";

async function Reading() {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return <article data-testid="server-reading"><h2>Alexandria experimental</h2><p>Conteúdo sintético renderizado no servidor.</p></article>;
}

export function Root() {
  return <html lang="pt-BR"><head><meta charSet="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Garden RSC Lab</title></head><body><main><h1>Garden RSC Lab</h1><Suspense fallback={<p>Carregando leitura…</p>}><Reading /></Suspense><Counter /></main></body></html>;
}
