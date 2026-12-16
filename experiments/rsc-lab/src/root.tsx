import { Suspense } from "react"
import { Counter } from "./counter"
import { readings, type ReadingId } from "./readings"

async function Reading({ id }: { id: ReadingId }) {
  await new Promise((resolve) => setTimeout(resolve, 250))
  const reading = readings[id]
  return (
    <article data-testid="server-reading">
      <h2>{reading.title}</h2>
      <p>{reading.body}</p>
    </article>
  )
}

export function Root({ id }: { id: ReadingId }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{readings[id].title}</title>
      </head>
      <body>
        <main>
          <h1>Garden RSC Lab</h1>
          <nav aria-label="Leituras">
            <a
              data-rsc-nav
              href="/?reading=alexandria"
              aria-current={id === "alexandria" ? "page" : undefined}
            >
              Alexandria
            </a>
            {" · "}
            <a
              data-rsc-nav
              href="/?reading=jardim"
              aria-current={id === "jardim" ? "page" : undefined}
            >
              Jardim
            </a>
          </nav>
          <Suspense key={id} fallback={<p>Carregando leitura…</p>}>
            <Reading id={id} />
          </Suspense>
          <Counter />
        </main>
      </body>
    </html>
  )
}
