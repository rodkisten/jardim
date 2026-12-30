import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, CardContent } from "@rodkisten/girassol/react";
import { listLifeConflicts, resolveLifeConflict, type LifeConflict } from "./life-conflicts";
import { listLegacyLifeAssets, recoverLegacyLifeAsset } from "./life-legacy";
import { discardLifeVersion, restoreLifeVersion } from "./life-versions";
import { lifeDB, type LifeVersion } from "./store";
import { LifeBackupControl } from "./LifeBackupControl";
import { LifeMaintenanceControl } from "./LifeMaintenanceControl";

function describe(payload: Record<string, unknown> | null | undefined) {
  if (payload === undefined) return "Versão indisponível. Sincronize novamente.";
  if (payload === null) return "Exclusão";
  return [payload.title, payload.original, payload.narrative, payload.name]
    .filter((value): value is string => typeof value === "string" && Boolean(value))
    .join("\n") || String(payload.kind ?? "Registro");
}

function ConflictCard({ conflict, busy, run }: {
  conflict: LifeConflict;
  busy: boolean;
  run: (action: () => Promise<unknown>) => void;
}) {
  const remote = conflict.remote;
  const blocked = Boolean(remote?.deleted && conflict.local);
  return (
    <Card>
      <CardContent className="space-y-3 p-3">
        <p className="text-sm font-medium">{conflict.collection === "life_entries" ? "Lembrança" : conflict.collection === "life_assets" ? "Mídia" : "Contexto"}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-md border p-2">
            <p className="text-xs font-medium">Neste dispositivo</p>
            <p className="whitespace-pre-wrap break-words text-sm">{describe(conflict.local)}</p>
            <details><summary className="text-xs">Detalhes</summary><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(conflict.local, null, 2)}</pre></details>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-xs font-medium">Nuvem {remote && "· revisão " + remote.revision}</p>
            <p className="whitespace-pre-wrap break-words text-sm">{describe(remote?.payload)}</p>
            <details><summary className="text-xs">Detalhes</summary><pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(remote?.payload, null, 2)}</pre></details>
          </div>
        </div>
        {blocked && <p className="text-xs text-muted-foreground">Excluída na nuvem. Aceite a exclusão para arquivar a cópia local; ela poderá ser recuperada com um novo identificador.</p>}
        {conflict.collection === "life_assets" && <p className="text-xs text-muted-foreground">Aceitar mídia legada recupera os bytes disponíveis, sem afirmar integridade histórica quando faltam checksums.</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy || !remote || blocked} onClick={() => run(() => resolveLifeConflict(conflict, "local"))}>Manter local</Button>
          <Button variant="outline" disabled={busy || !remote} onClick={() => run(() => resolveLifeConflict(conflict, "remote"))}>Aceitar nuvem</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function VersionCard({ version, busy, run }: {
  version: LifeVersion;
  busy: boolean;
  run: (action: () => Promise<unknown>) => void;
}) {
  const snapshot = version.snapshot;
  const canRestore = Boolean(snapshot && (version.collection !== "life_assets" || (!version.remoteOnly && "blob" in snapshot)));
  const { blob: _blob, original: _original, ...metadata } = (snapshot && "blob" in snapshot ? snapshot : {}) as Record<string, unknown>;
  const summary = snapshot && "blob" in snapshot ? metadata : snapshot;
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{new Date(version.createdAt).toLocaleString("pt-BR")} · {version.reason}</p>
      <p className="whitespace-pre-wrap break-words text-sm">{describe(summary)}</p>
      {version.recoveryHashes && <p className="text-xs text-muted-foreground">Checksum calculado na recuperação; não comprova a integridade histórica.</p>}
      <details><summary className="text-xs">Dados preservados</summary><pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(summary, null, 2)}</pre></details>
      <div className="flex flex-wrap gap-2">
        {canRestore && <Button variant="outline" disabled={busy} onClick={() => run(() => restoreLifeVersion(version))}>Restaurar como cópia</Button>}
        <Button variant="outline" disabled={busy} onClick={() => {
          if (window.confirm("Remover definitivamente esta versão deste dispositivo?")) run(() => discardLifeVersion(version.id));
        }}>Apagar versão local</Button>
      </div>
    </div>
  );
}

export function LifeRecoveryPanel() {
  const conflicts = useLiveQuery(listLifeConflicts);
  const legacy = useLiveQuery(listLegacyLifeAssets);
  const [limit, setLimit] = useState(20);
  const versions = useLiveQuery(() => lifeDB().versions.orderBy("createdAt").reverse().limit(limit).toArray(), [limit]);
  const count = useLiveQuery(() => lifeDB().versions.count());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage("Operação concluída neste dispositivo. Envie à nuvem quando necessário.");
    } catch {
      setMessage("Operação não concluída. Dados preservados; sincronize e revise novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="space-y-3 rounded-lg border p-3" data-ph-no-capture>
      <summary className="cursor-pointer font-medium">Central de recuperação · {conflicts?.length ?? 0} conflitos</summary>
      <p role="status" className="text-sm">{message}</p>
      <LifeBackupControl />
      <LifeMaintenanceControl />
      <h3 className="text-sm font-semibold">Conflitos</h3>
      {conflicts?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum conflito registrado.</p>}
      {conflicts?.map((conflict) => <ConflictCard key={conflict.key} conflict={conflict} busy={busy} run={run} />)}
      <h3 className="text-sm font-semibold">Mídias legadas</h3>
      <p className="text-xs text-muted-foreground">A recuperação consulta o arquivo privado e valida os metadados disponíveis. Não envia arquivos nem altera a nuvem.</p>
      {legacy?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma mídia legada ausente.</p>}
      {legacy?.map((item) => <div key={item.row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
        <span className="break-all text-sm">{item.asset.name}</span>
        <Button variant="outline" disabled={busy} onClick={() => run(() => recoverLegacyLifeAsset(item))}>Recuperar mídia</Button>
      </div>)}
      <h3 className="text-sm font-semibold">Versões neste dispositivo · {count ?? 0}</h3>
      <p className="text-xs text-muted-foreground">O histórico conserva dados anteriores, inclusive mídias removidas. Apague versões locais individualmente se não quiser mantê-las. Cópias restauradas recebem uma nova identidade; anexos não são duplicados automaticamente.</p>
      {versions?.map((version) => <VersionCard key={version.id} version={version} busy={busy} run={run} />)}
      {(count ?? 0) > limit && <Button variant="outline" onClick={() => setLimit((value) => value + 20)}>Mais versões</Button>}
    </details>
  );
}
