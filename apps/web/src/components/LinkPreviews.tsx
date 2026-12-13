import { useModules } from "../hooks/useModules";
import { CulturalCard } from "./CulturalCard";
import { culturalLink } from "../utils/cultural-link";
import {
  ExternalLink,
  Link2,
  GitBranch,
  FileCode,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { extractLinks, describeLink } from "../utils/link-preview";
import { loadLink, type LinkMetadata } from "../utils/link-cache";
import { reportPreview } from "../utils/preview-image";
import { GardenTweet, isTweetLink } from "./GardenTweet";

export function LinkCard({ value }: { value: string }) {
  return isTweetLink(value) ? <GardenTweet value={value} /> : <GenericLinkCard value={value} />;
}

function GenericLinkCard({ value }: { value: string }) {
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
  const [image, setImage] = useState("");
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  useEffect(() => setThumbnailFailed(false), [value, refresh]);
  useEffect(() => {
    setImage("");
    if (!metadata?.image) return;
    const url = URL.createObjectURL(metadata.image);
    setImage(url);
    return () => URL.revokeObjectURL(url);
  }, [metadata]);
  const thumbnail =
    metadata && !thumbnailFailed && navigator.onLine
      ? metadata.imageAsset
        ? metadata.imageAsset + "?preset=preview"
        : "/v2/link-thumbnail?url=" +
          encodeURIComponent(value) +
          "&refresh=" +
          refresh
      : "";
  const link = describeLink(value);
  if (!link) return null;
  const github =
    link.host === "github.com"
      ? new URL(link.href).pathname.split("/").filter(Boolean)
      : [];
  const repository =
    github.length >= 2 ? github.slice(0, 2).join("/") : undefined;
  const isFile = github[2] === "blob";
  const Icon = isFile ? FileCode : repository ? GitBranch : Link2;
  const host = link.host.replace(/^www\./, "");
  const social =
    host === "instagram.com"
      ? "Instagram"
      : host === "tiktok.com"
        ? "TikTok"
        : host === "threads.net" || host === "threads.com"
          ? "Threads"
          : host === "x.com" || host === "twitter.com"
            ? "X"
            : undefined;
  const kind =
    social === "Instagram" && new URL(link.href).pathname.startsWith("/reel/")
      ? "Reel"
      : social
        ? "Publicação"
        : "Link";
  const source = thumbnail || image;
  return (
    <div className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      <a
        aria-busy={loading}
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className="block min-w-0 font-sans no-underline"
      >
        {source && (
          <div className="relative aspect-video overflow-hidden bg-muted">
            <img
              key={source}
              src={source}
              alt=""
              onLoad={(event) =>
                reportPreview(
                  host,
                  source === image ? "blob" : "http",
                  "loaded",
                  event.currentTarget.naturalWidth,
                  event.currentTarget.naturalHeight,
                )
              }
              onError={() => {
                reportPreview(
                  host,
                  source === image ? "blob" : "http",
                  "image_error",
                );
                if (source === image) setImage("");
                else setThumbnailFailed(true);
              }}
              className="size-full object-cover"
            />
          </div>
        )}
        <div className="min-w-0 space-y-2 p-3 pr-12">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Icon className="size-4 text-primary" />
            {social ? social + " · " + kind : link.host}
            <ExternalLink className="ml-auto size-3" />
          </div>
          <p className="line-clamp-3 break-words text-sm font-medium">
            {isFile
              ? github.at(-1)
              : metadata?.title || repository || link.title}
          </p>
          {loading && (
            <div
              aria-hidden="true"
              className="my-1 h-2 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none"
            />
          )}
          {metadata?.description && (
            <p className="line-clamp-2 text-xs text-muted-foreground">
              {metadata.description}
            </p>
          )}
          <p className="truncate text-xs text-muted-foreground">
            {repository
              ? `${repository} · ${isFile ? github[3] : link.host}`
              : link.host}
          </p>
        </div>
      </a>
      <button
        type="button"
        title="Atualizar preview"
        aria-label="Atualizar preview"
        disabled={loading}
        onClick={() => setRefresh((n) => n + 1)}
        className="absolute bottom-2 right-2 rounded-md bg-card p-2 text-muted-foreground hover:bg-muted disabled:opacity-40"
      >
        <RefreshCw className="size-4" />
      </button>
    </div>
  );
}
export function LinkPreviews({
  text,
  fallback = null,
}: {
  text: string;
  fallback?: ReactNode;
}) {
  const preferences = useModules();
  const links = preferences.richCards
    ? [
        ...new Set(
          extractLinks(text).map((value) => culturalLink(value)?.href ?? value),
        ),
      ].filter((value) => {
        const provider = culturalLink(value)?.provider ?? "Web";
        return preferences.providers[
          provider as keyof typeof preferences.providers
        ];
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
  ) : (
    fallback
  );
}
