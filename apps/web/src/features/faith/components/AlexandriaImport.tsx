import {
  CatechismIntegrity,
  type CatechismCoverage,
} from "./CatechismIntegrity";
import { AlexandriaEssentials } from "./AlexandriaEssentials";
import { AlexandriaCatalog } from "./AlexandriaCatalog";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Input } from "@rodkisten/girassol/react";

type Preview = {
  url: string;
  sourceId?: string;
  sha256: string;
  parserVersion: string;
  contentSha256: string;
  unitCount: number;
  catechismIntegrity?: CatechismCoverage;
  documents?: { url: string; unitCount: number }[];
  sample: { ordinal: number; reference: string; body: string }[];
};

async function post<T>(path: string, input: unknown): Promise<T> {
  const response = await fetch("/faith/alexandria/" + path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(
      typeof result?.error === "string"
        ? result.error
        : "Não foi possível concluir a operação (" + response.status + ").",
    );
  }
  return response.json();
}

export function AlexandriaImport({ bibleOnly }: { bibleOnly: boolean }) {
  const client = useQueryClient();
  const [url, setUrl] = useState("");
  const [catalogUrl, setCatalogUrl] = useState("");
  const [chapters, setChapters] = useState<string[] | undefined>();
  const [manifest, setManifest] = useState<File | null>(null);
  const preview = useMutation({
    mutationFn: async (value: string) => {
      if (manifest && manifest.size > 7 * 1024 * 1024)
        throw new Error("Manifesto excede 7 MiB.");
      return post<Preview>("preview", {
        url: value,
        chapters,
        manifest: manifest ? JSON.parse(await manifest.text()) : undefined,
      });
    },
  });
  const imported = useMutation({
    mutationFn: async (input: Record<string, unknown>) =>
      post("import", {
        ...input,
        manifest: manifest ? JSON.parse(await manifest.text()) : undefined,
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["scriptorium"] }),
  });
  const [showManifest, setShowManifest] = useState(false);
  const pdfInput = !chapters && (/\.pdf(?:[?#]|$)/i.test(url) || showManifest);
  const suggested = preview.data ? suggestEdition(preview.data) : null;
  const busy = preview.isPending || imported.isPending;
  return (
    <details className="rounded-2xl border border-border bg-card p-4">
      <summary className="cursor-pointer font-semibold">
        Alexandria · Importar por URL
      </summary>
      {!bibleOnly && (
        <AlexandriaEssentials
          disabled={busy}
          onCatalog={setCatalogUrl}
          onChoose={(value) => {
            setUrl(value);
            setManifest(null);
            setShowManifest(false);
            setChapters(undefined);
            preview.reset();
            imported.reset();
          }}
        />
      )}
      <AlexandriaCatalog
        key={catalogUrl}
        initialUrl={catalogUrl}
        onChoose={(value) => {
          setUrl(value);
          setManifest(null);
          setShowManifest(false);
          setChapters(undefined);
          preview.reset();
          imported.reset();
        }}
        onCollection={(catalog, selected) => {
          setUrl(catalog);
          setChapters(selected);
          setManifest(null);
          preview.reset();
          imported.reset();
        }}
        disabled={busy}
      />
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          imported.reset();
          preview.mutate(url.trim());
        }}
      >
        <label className="block text-sm">
          URL da obra
          <Input
            type="url"
            required
            value={url}
            disabled={busy}
            onChange={(event) => {
              setUrl(event.target.value);
              setManifest(null);
              setShowManifest(false);
              setChapters(undefined);
              preview.reset();
              imported.reset();
            }}
          />
        </label>
        {chapters && (
          <p className="text-sm">
            {chapters.length} páginas selecionadas para uma única obra.{" "}
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                setChapters(undefined);
                preview.reset();
                imported.reset();
              }}
            >
              Limpar seleção
            </Button>
          </p>
        )}
        {!chapters && !pdfInput && (
          <button
            type="button"
            className="text-xs text-muted-foreground underline"
            onClick={() => setShowManifest(true)}
          >
            Importar PDF com manifesto
          </button>
        )}
        {pdfInput && (
          <label className="block text-sm">
            Manifesto Poppler (PDF, opcional)
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={(event) => {
                setManifest(event.target.files?.[0] ?? null);
                preview.reset();
                imported.reset();
              }}
            />
          </label>
        )}
        <Button type="submit" disabled={busy || !url.trim()}>
          Pré-visualizar
        </Button>
      </form>
      {preview.data && (
        <form
          key={preview.data.contentSha256}
          className="mt-4 space-y-3 pb-24"
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const data = preview.data;
            if (!data || busy) return;
            imported.mutate({
              url: data.url,
              chapters,
              expectedSha256: data.sha256,
              parserVersion: data.parserVersion,
              contentSha256: data.contentSha256,
              title: fields.get("title"),
              label: fields.get("label"),
              kind: bibleOnly ? "bible" : fields.get("kind"),
              permission: {
                basis: fields.get("basis"),
                evidence: fields.get("evidence"),
              },
            });
          }}
        >
          <p className="text-sm text-muted-foreground">
            {preview.data.unitCount} unidades encontradas
            {preview.data.documents
              ? " em " + preview.data.documents.length + " páginas"
              : ""}
          </p>
          {preview.data.catechismIntegrity && (
            <CatechismIntegrity coverage={preview.data.catechismIntegrity} />
          )}
          <div className="max-h-[45dvh] overflow-auto rounded-lg border border-border p-3">
            {preview.data.sample.map((unit) => (
              <article key={unit.ordinal} className="mb-3">
                <h3 className="font-semibold">{unit.reference}</h3>
                <p className="whitespace-pre-wrap break-words text-sm">
                  {unit.body}
                </p>
              </article>
            ))}
          </div>
          <fieldset disabled={busy || imported.isSuccess} className="space-y-3">
            <label className="block text-sm">
              Título
              <Input
                name="title"
                defaultValue={suggested?.title}
                required
                maxLength={256}
              />
            </label>
            <label className="block text-sm">
              Edição
              <Input
                name="label"
                defaultValue={suggested?.label}
                required
                maxLength={256}
              />
            </label>
            {!bibleOnly && (
              <label className="block text-sm">
                Categoria
                <select
                  name="kind"
                  defaultValue={suggested?.kind}
                  className="block w-full rounded-lg border border-border bg-background p-2"
                >
                  <option value="book">Livro</option>
                  <option value="document">Documento</option>
                  <option value="catechism">Catecismo</option>
                  <option value="bible">Bíblia</option>
                </select>
              </label>
            )}
            <label className="block text-sm">
              Autorização
              <select
                name="basis"
                required
                className="block w-full rounded-lg border border-border bg-background p-2"
              >
                <option value="">Selecione</option>
                <option value="public-domain">Domínio público</option>
                <option value="open-license">Licença aberta</option>
                <option value="private-authorized">
                  Uso privado autorizado
                </option>
              </select>
            </label>
            <label className="block text-sm">
              Evidência da autorização
              <Input name="evidence" required maxLength={512} />
            </label>
            <Button type="submit" disabled={busy || imported.isSuccess}>
              Adicionar ao Scriptorium
            </Button>
          </fieldset>
        </form>
      )}
      <p role="status" className="mt-2 text-sm text-muted-foreground">
        {busy
          ? "Processando…"
          : imported.isSuccess
            ? "Obra importada."
            : (imported.error ?? preview.error)?.message}
      </p>
    </details>
  );
}

function suggestEdition(preview: Preview) {
  const url = new URL(preview.url);
  const catechism = /\/archive\/(?:cathechism_po|ccc)\//i.test(url.pathname);
  const vatican = /^(www\.)?vatican\.va$/.test(url.hostname);
  const letter = /laetamur/i.test(url.pathname);
  const first = preview.sample[0]?.body.trim().split("\n")[0] ?? "";
  const title =
    catechism && preview.documents
      ? "Catecismo da Igreja Católica"
      : letter && vatican
        ? "Laetamur magnopere"
        : first.slice(0, 160) ||
          url.pathname.split("/").filter(Boolean).at(-1) ||
          url.hostname;
  return {
    title,
    label:
      letter && vatican
        ? "Vaticano · Português · 1997"
        : vatican
          ? "Vaticano · edição digital"
          : url.hostname,
    kind: catechism ? "catechism" : vatican ? "document" : "book",
  };
}
