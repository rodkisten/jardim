import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Input } from "@rodkisten/girassol/react";

export function ScriptoriumUpload({ bibleOnly }: { bibleOnly: boolean }) {
  const client = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState(bibleOnly ? "bible" : "book");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function upload() {
    if (!file || busy || !title.trim() || !label.trim()) return;
    if (file.size > 32 * 1024 * 1024) {
      setStatus("Limite: 32 MiB.");
      return;
    }
    setBusy(true);
    try {
      setStatus("Enviando PDF…");
      const response = await fetch("/faith/scriptorium/upload", {
        method: "POST",
        body: file,
        headers: { "Content-Type": "application/pdf" },
      });
      if (!response.ok) throw Error("Upload falhou: HTTP " + response.status);
      const original = await response.json();
      setStatus("Registrando edição…");
      const edition = await fetch("/faith/scriptorium/editions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          label: label.trim(),
          kind,
          sourceSha256: original.sourceSha256,
        }),
      });
      if (!edition.ok) throw Error("Cadastro falhou: HTTP " + edition.status);
      await client.invalidateQueries({ queryKey: ["scriptorium", "catalog"] });
      setStatus(
        "PDF armazenado e edição cadastrada. A leitura ficará disponível após a importação do texto.",
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Falha no envio");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="rounded-2xl border border-border bg-card p-4">
      <summary className="cursor-pointer font-semibold">Adicionar obra</summary>
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void upload();
        }}
      >
        <label className="block text-sm">
          Arquivo PDF
          <input
            className="mt-1 block w-full text-sm"
            type="file"
            accept=".pdf,application/pdf"
            disabled={busy}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>
        <label className="block text-sm">
          Título
          <Input
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="block text-sm">
          Edição
          <Input
            required
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />
        </label>
        {!bibleOnly && (
          <label className="block text-sm">
            Categoria
            <select
              className="block w-full rounded-lg border border-border bg-background p-2"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              <option value="bible">Bíblia</option>
              <option value="catechism">Catecismo</option>
              <option value="document">Documento</option>
              <option value="book">Livro</option>
            </select>
          </label>
        )}
        <Button
          type="submit"
          disabled={busy || !file || !title.trim() || !label.trim()}
        >
          {busy ? "Processando…" : "Enviar PDF"}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {status}
        </p>
      </form>
    </details>
  );
}
