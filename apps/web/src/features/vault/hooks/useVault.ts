import { type ComposerSnapshot } from "../../../utils/composer-store";
import { inventory } from "../../../utils/vault-inventory";
import { useState } from "react";
import { type VaultPreview } from "../../../utils/vault-media";
export function useVault() {
  const [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [file, setFile] = useState<File>(),
    [preview, setPreview] = useState<VaultPreview>(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [progress, setProgress] = useState(0),
    [audit, setAudit] = useState<ReturnType<typeof inventory>>();
  const [draftFile, setDraftFile] = useState<File>();
  const [draftPreview, setDraftPreview] = useState<ComposerSnapshot>();
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setProgress(0);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operação indisponível");
    } finally {
      setBusy(false);
    }
  }
  return {
    password,
    setPassword,
    confirmation,
    setConfirmation,
    file,
    setFile,
    preview,
    setPreview,
    busy,
    message,
    setMessage,
    error,
    progress,
    setProgress,
    audit,
    setAudit,
    draftFile,
    setDraftFile,
    draftPreview,
    setDraftPreview,
    run,
  };
}
