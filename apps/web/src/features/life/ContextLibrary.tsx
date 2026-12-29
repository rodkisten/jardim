import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { lifeDB } from "./store";
import { contextLabels, type LifeContext } from "./context-domain";
import { ContextEditor } from "./ContextEditor";
import { describeDate } from "./temporal";

export function ContextLibrary() {
  const contexts = useLiveQuery(() => lifeDB().contexts.toArray());
  const [editing, setEditing] = useState<LifeContext | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <section className="space-y-4">
      <h2 className="font-serif text-2xl">Pessoas e capítulos</h2>
      <Button onClick={() => setCreating(true)}>Adicionar contexto</Button>
      {(creating || editing) && (
        <ContextEditor
          key={editing?.id ?? "new"}
          entry={editing}
          people={contexts?.filter((item) => item.kind === "person") ?? []}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
      {contexts?.map((item) => (
        <article key={item.id} className="space-y-2 rounded-xl border p-4">
          <p className="text-xs text-primary">{contextLabels[item.kind]}</p>
          <h3 className="break-words font-medium">{item.name}</h3>
          <p className="text-sm text-muted-foreground">
            {describeDate(item.temporal)}
          </p>
          {item.kind === "relationship" && (
            <p className="text-sm">
              {contexts.find((person) => person.id === item.personId)?.name}
            </p>
          )}
          <Button variant="outline" onClick={() => setEditing(item)}>
            Editar
          </Button>
        </article>
      ))}
    </section>
  );
}
