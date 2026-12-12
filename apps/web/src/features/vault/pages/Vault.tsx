import { ShieldCheck } from "lucide-react";
import { useVault } from "../hooks/useVault";
import { VaultBackup } from "../components/VaultBackup";
import { VaultRestore } from "../components/VaultRestore";
import { VaultDraft } from "../components/VaultDraft";
export function Vault() {
  const state = useVault();
  const { busy, progress, error, message } = state;
  return (
    <section className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <ShieldCheck className="text-primary" /> Cofre
      </h1>
      <p className="text-sm text-muted-foreground">
        Backup criptografado das memórias disponíveis neste dispositivo. Inclui
        anexos locais. Inclui cápsulas, imagens originais disponíveis e
        snapshots de revisões locais. Rascunhos possuem um arquivo criptografado
        separado.
      </p>
      <VaultBackup state={state} />
      <VaultRestore state={state} />
      <VaultDraft state={state} />
      {busy && <progress className="w-full" max={100} value={progress} />}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <p className="text-xs text-muted-foreground">
        A senha não é armazenada. Sem ela não há recuperação do arquivo. A
        criptografia protege o arquivo exportado, não o banco local.
      </p>
    </section>
  );
}
