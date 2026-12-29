import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB } from "./store";
import { AssetImport } from "./AssetImport";
import { AssetCard } from "./AssetCard";

export function MemoryAlbum({ entryId }: { entryId?: string }) {
  const assets = useLiveQuery(
    () =>
      entryId
        ? lifeDB().assets.where("entryId").equals(entryId).toArray()
        : lifeDB().assets.toArray(),
    [entryId],
  );

  return (
    <section className="space-y-3">
      <h3 className="font-medium">Acervo</h3>
      {entryId && <AssetImport entryId={entryId} />}
      {!assets && <p role="status">Carregando arquivos…</p>}
      {assets?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhum arquivo associado.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {assets?.map((asset) => (
          <AssetCard key={asset.id} asset={asset} />
        ))}
      </div>
    </section>
  );
}
