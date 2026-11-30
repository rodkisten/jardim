import { useModules } from '../hooks/useModules';
import { CulturalCard } from './CulturalCard';
import { culturalLink } from '../utils/cultural-link';
import { ExternalLink, Link2, GitBranch, FileCode, RefreshCw } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { extractLinks, describeLink } from '../utils/link-preview';
import { loadLink, type LinkMetadata } from '../utils/link-cache';
export function LinkCard({ value }: { value: string }) {
  const [metadata, setMetadata] = useState<LinkMetadata>();
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setMetadata(undefined);
    setLoading(true);
    void loadLink(value, controller.signal, refresh > 0).then((result) => {
      if (!controller.signal.aborted) {
        setMetadata(result);
        setLoading(false);
      }
    });
    return () => controller.abort();
  }, [value, refresh]);
  const [image, setImage] = useState('');
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  useEffect(() => setThumbnailFailed(false), [value, refresh]);
  useEffect(() => {
    setImage('');
    if (!metadata?.image) return;
    const url = URL.createObjectURL(metadata.image);
    setImage(url);
    return () => URL.revokeObjectURL(url);
  }, [metadata]);
  const thumbnail = metadata && !thumbnailFailed && navigator.onLine ? '/v2/link-thumbnail?url=' + encodeURIComponent(value) + '&refresh=' + refresh : '';
  const link = describeLink(value);
  if (!link) return null;
  const github = link.host === 'github.com' ? new URL(link.href).pathname.split('/').filter(Boolean) : [];
  const repository = github.length >= 2 ? github.slice(0, 2).join('/') : undefined;
  const isFile = github[2] === 'blob';
  const Icon = isFile ? FileCode : repository ? GitBranch : Link2;
  return (
    <div className="flex min-w-0 items-center gap-1 rounded-xl border border-border bg-card">
    <a
      aria-busy={loading}
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-0 flex-1 items-center gap-2 p-2 font-sans no-underline"
    >
      {image || thumbnail ? (
        <img key={image || thumbnail} src={image || thumbnail} alt="" onError={() => { if (image) setImage(''); else setThumbnailFailed(true); }} className="size-20 shrink-0 rounded-lg object-cover" />
      ) : (
        <div className="rounded-lg bg-muted p-3">
          <Icon className="size-5 text-primary" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-3 break-words text-sm font-medium">{isFile ? github.at(-1) : metadata?.title || repository || link.title}</p>
        {loading && <div aria-hidden="true" className="my-1 h-2 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />}
        {metadata?.description && (
          <p className="line-clamp-2 text-xs text-muted-foreground">{metadata.description}</p>
        )}
        <p className="truncate text-xs text-muted-foreground">{repository ? `${repository} · ${isFile ? github[3] : link.host}` : link.host}</p>
      </div>
      <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
    </a>
    <button type="button" title="Atualizar preview" aria-label="Atualizar preview" disabled={loading} onClick={() => setRefresh((n) => n + 1)} className="mr-2 rounded-md p-2 text-muted-foreground hover:bg-muted disabled:opacity-40"><RefreshCw className="size-4" /></button>
    </div>
  );
}
export function LinkPreviews({ text, fallback = null }: { text: string; fallback?: ReactNode }) {
  const preferences = useModules();
  const links = preferences.richCards
    ? [...new Set(extractLinks(text).map((value) => culturalLink(value)?.href ?? value))].filter((value) => {
        const provider = culturalLink(value)?.provider ?? 'Web';
        return preferences.providers[provider as keyof typeof preferences.providers];
      })
    : [];
  return links.length ? (
    <div className="space-y-2">
      {links.map((value) =>
        culturalLink(value) ? (
          <CulturalCard key={value} value={value} />
        ) : (
          <LinkCard key={value} value={value} />
        ),
      )}
    </div>
  ) : fallback;
}
