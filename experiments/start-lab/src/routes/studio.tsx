import { createFileRoute } from "@tanstack/react-router"
import { LabShell } from "../lab-shell"
export const Route = createFileRoute("/studio")({ component: Page })
function Page() {
  return (
    <LabShell>
      <h1 className="font-serif text-4xl">Studio</h1>
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-serif text-xl">Editor e áudio</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Integração ainda pendente. Nenhum microfone, arquivo ou dado privado é
          acessado neste laboratório.
        </p>
      </section>
    </LabShell>
  )
}
