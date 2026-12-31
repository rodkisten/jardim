import { Button } from "@rodkisten/girassol/react";
import { StorageDiagnostic } from "./StorageDiagnostic";
import { useQuery } from "@tanstack/react-query";
import { migrateLife } from "./store";
import { LifeWorkspace } from "./LifeWorkspace";

async function readSession() {
  const response = await fetch("/v2/auth/session", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) return false;
  const data: unknown = await response.json();
  return (
    typeof data === "object" &&
    data !== null &&
    "authenticated" in data &&
    data.authenticated === true
  );
}

export function LifePage() {
  const enabled = import.meta.env.VITE_LIFE_ALPHA !== "false";
  const session = useQuery({
    queryKey: ["life", "session"],
    queryFn: readSession,
    enabled: enabled && typeof window !== "undefined",
    retry: false,
  });
  const migration = useQuery({
    queryKey: ["life", "migration"],
    queryFn: async () => {
      await migrateLife();
      return true;
    },
    enabled: enabled && session.data === true,
    retry: false,
    staleTime: Infinity,
  });
  if (!enabled) {
    return <p className="p-4">LIFE ainda não está habilitado.</p>;
  }
  if (session.isPending) return <p role="status" className="p-4 text-sm text-muted-foreground">Abrindo sua história…</p>;
  if (session.isError || session.data !== true) {
    return (
      <p className="p-4">Entre no Jardim para acessar o LIFE experimental.</p>
    );
  }
  if (migration.isError)
    return (
      <section data-ph-no-capture className="space-y-3 p-4"><p role="alert">Não foi possível preparar o armazenamento local. Os dados antigos não foram apagados.</p>
        <Button variant="outline" disabled={migration.isFetching} onClick={() => void migration.refetch()}>{migration.isFetching ? "Tentando…" : "Tentar novamente"}</Button>
        <StorageDiagnostic />
      </section>
    );
  if (!migration.data) return <p role="status">Preparando lembranças…</p>;
  return <LifeWorkspace />;
}
