import { DisplayDate } from "../../../components/DisplayDate";
import { Button, Card, CardContent } from "@rodkisten/girassol/react";
import { useInboxPage } from "../hooks/useInboxPage";
export function Inbox() {
  const { items, pending, error, busy, refresh, decide } = useInboxPage();
  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Inbox</h1>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void refresh()}
        >
          Atualizar
        </Button>
      </header>
      <p className="text-sm text-muted-foreground">
        Capturas aguardando sua aprovação. {pending.length} decisões pendentes
        de sincronização.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {items.length === 0 && <p>Nenhuma captura disponível.</p>}
      {items.map((item) => (
        <Card key={item.id}>
          <CardContent className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {item.source} · {item.kind} ·{" "}
              {<DisplayDate value={item.observedAt} />}
            </p>
            <h2 className="font-medium">{item.title}</h2>
            {item.url && <p className="break-all text-xs">{item.url}</p>}
            <div className="flex gap-2">
              <Button
                type="button"
                disabled={busy || pending.some((p) => p.id === item.id)}
                onClick={() => void decide(item.id, "approved")}
              >
                Plantar
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy || pending.some((p) => p.id === item.id)}
                onClick={() => void decide(item.id, "dismissed")}
              >
                Descartar
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
