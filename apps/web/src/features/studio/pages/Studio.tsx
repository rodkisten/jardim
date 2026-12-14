import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AudioLines, MapPin, Search } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import { VoiceRecorder } from "../../media/components/VoiceRecorder";
import { MediaPreview } from "../../media/components/MediaPreview";
import { studioDb, type StudioLocation, type StudioRecording } from "../studio-store";
import { uploadDraftAttachments } from "../../../utils/composer-cloud-media";

export function Studio() {
  const [title, setTitle] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "oldest">("recent");
  const [location, setLocation] = useState<StudioLocation>();
  const [error, setError] = useState("");
  const recordings = useLiveQuery(() => studioDb.recordings.orderBy("createdAt").reverse().toArray(), []) ?? [];
  const [uploading, setUploading] = useState<string>();
  async function syncRecording(recording: StudioRecording) {
    if (uploading) return;
    setUploading(recording.id);
    setError("");
    try {
      const [manifest] = await uploadDraftAttachments([recording], () => true);
      await studioDb.recordings.update(recording.id, { mediaId: manifest.mediaId });
    } catch { setError("Não foi possível enviar a gravação. Sua cópia local foi preservada."); }
    finally { setUploading(undefined); }
  }
  function locate() {
    if (!navigator.geolocation) { setError("Localização indisponível."); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocation({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy });
    }, () => setError("Não foi possível obter a localização."), { timeout: 10000, maximumAge: 0 });
  }
  async function save(files: File[]) {
    try {
      await studioDb.recordings.bulkAdd(files.filter(file => file.type.startsWith("audio/")).map(file => ({
        id: crypto.randomUUID(), blob: file, name: file.name, lastModified: file.lastModified,
        title: title.trim() || "Gravação de voz", createdAt: Date.now(), location,
      })));
      setTitle(""); setLocation(undefined); setError("");
    } catch { setError("Não foi possível salvar no catálogo local."); }
  }
  return <section className="mx-auto max-w-2xl space-y-6 pb-24">
    <header className="space-y-2"><p className="text-xs uppercase tracking-widest text-muted-foreground">Jardim / Studio</p><h1 className="text-3xl font-semibold tracking-tight">Estúdio.</h1><p className="text-sm text-muted-foreground">Um lugar para guardar sua voz.</p></header>
    <div className="relative space-y-4 overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-sm"><div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-primary/10 to-transparent"/>
      <div className="flex items-center gap-2 text-primary"><AudioLines className="size-5"/><span className="text-xs font-medium uppercase tracking-widest">Nova sessão</span></div>
      <input aria-label="Título da gravação" placeholder="Título opcional" value={title} maxLength={160} onChange={e => setTitle(e.target.value)} className="w-full rounded-xl bg-muted/40 p-3 text-sm"/>
      <div className="flex flex-wrap items-center gap-2"><Button type="button" variant="ghost" size="sm" onClick={locate}><MapPin className="size-4"/>{location ? "Localização adicionada" : "Adicionar localização"}</Button>{location && <Button type="button" variant="ghost" size="sm" onClick={() => setLocation(undefined)}>Remover</Button>}</div>
      <VoiceRecorder onFiles={files => void save(files)} onError={setError} onFallback={() => setError("Microfone indisponível.")}/>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
    <div className="space-y-3"><div className="flex items-center justify-between gap-2"><div><h2 className="text-xl font-medium">Minha biblioteca</h2><p className="text-xs text-muted-foreground">{recordings.length} gravações · neste dispositivo</p></div><Button type="button" size="sm" variant="ghost" onClick={() => setSort(s => s === "recent" ? "oldest" : "recent")}>{sort === "recent" ? "Recentes" : "Antigas"}</Button></div><label className="flex items-center gap-2 rounded-xl border border-border p-3"><Search className="size-4"/><input aria-label="Buscar gravações" placeholder="Buscar pelo título" value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm"/></label>
    {(sort === "recent" ? recordings : [...recordings].reverse()).filter(r => r.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(r => <article key={r.id} className="space-y-2 rounded-2xl border border-border bg-card p-3"><h3 className="font-medium">{r.title}</h3><p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString("pt-BR")}{r.location ? " · Localização registrada" : ""}</p><MediaPreview attachment={r}/><div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{r.mediaId ? "Áudio enviado" : "Cópia local"}</span>{!r.mediaId && <Button type="button" size="sm" variant="ghost" disabled={Boolean(uploading)} onClick={() => void syncRecording(r)}>{uploading === r.id ? "Enviando…" : "Enviar áudio"}</Button>}</div></article>)}
    {!recordings.length && <p className="text-sm text-muted-foreground">Suas gravações aparecerão aqui. Catálogo local neste dispositivo.</p>}</div>
  </section>;
}
