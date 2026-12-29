import { useMutation } from "@tanstack/react-query";
import { Button } from "@rodkisten/girassol/react";
import { syncLife } from "./life-sync";

export function LifeSyncControl() {
  const sync = useMutation({ mutationFn: syncLife });
  return (
    <div className="space-y-2">
      <Button disabled={sync.isPending} onClick={() => sync.mutate()}>
        {sync.isPending ? "Sincronizando…" : "Enviar lembranças à nuvem"}
      </Button>
      {sync.isError && (
        <p role="alert" className="text-sm">
          Sincronização incompleta. Dados locais preservados.
        </p>
      )}
      {sync.data && (
        <p role="status" className="text-sm">
          {sync.data.pending} operações LIFE ainda na fila.{" "}
          {sync.data.conflicts} conflitos preservados.{" "}
          {sync.data.incomplete} operações incompletas.
        </p>
      )}
    </div>
  );
}
