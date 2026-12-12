import { culturalLink } from "../../../utils/cultural-link";
import { safeWebUrl } from "../../../utils/link-preview";
import type { providers } from "../../../hooks/useModules";
import type { ActivityRecord } from "./types";

type Provider = (typeof providers)[number];
type Kind =
  | "repository"
  | "file"
  | "folder"
  | "code"
  | "video"
  | "music"
  | "poster"
  | "search"
  | "post"
  | "web";

export type ActivityPresentation = {
  title: string;
  host: string;
  kind: Kind;
  provider: Provider;
  context?: string;
  href?: string;
  previewUrl?: string;
  automatic?: boolean;
};

export const kindLabels: Record<Kind, string> = {
  repository: "Repositório",
  file: "Arquivo",
  folder: "Pasta",
  code: "Código",
  video: "Vídeo",
  music: "Áudio",
  poster: "Cinema e TV",
  search: "Busca",
  post: "Publicação",
  web: "Página",
};

const privatePath =
  /(?:^|\/)(?:account[s]?|admin|auth|billing|callback|checkout|dashboard|inbox|invite|login|logout|messages|oauth|password|payment[s]?|private|profile|reset|secret[s]?|session[s]?|settings|signin|signup|sign-in|sign-up|token[s]?)(?:\/|$)/i;
const publicPath =
  /(?:^|\/)(?:article[s]?|blog|docs|documentation|news|post[s]?|press|read|reference|wiki)(?:\/|$)/i;

function canPreview(url: URL) {
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return false;
  }
  return (
    !url.port &&
    !url.search &&
    !url.hash &&
    host.includes(".") &&
    !/^\d+(?:\.\d+){3}$/.test(host) &&
    !/(?:^|\.)(?:localhost|local|internal|lan|test|invalid|migos\.club)$/.test(
      host,
    ) &&
    !/^(?:accounts|admin|auth|dashboard|drive|intranet|mail|myactivity|private|sso)\./.test(
      host,
    ) &&
    host !== "docs.google.com" &&
    !privatePath.test(pathname)
  );
}

export function describeActivity(item: ActivityRecord): ActivityPresentation {
  const url = safeWebUrl(item.url);
  const href = url?.protocol === "https:" ? url.href : undefined;
  const host = url?.hostname.replace(/^www\./, "") || item.product;
  const title =
    item.detail
      .replace(
        /^(?:Visitou|Acessou|Assistiu(?: a)?|Pesquisou(?: por)?)\s+/i,
        "",
      )
      .trim() || item.detail;
  const search = /^Pesquisou\b/i.test(item.detail);
  const base: ActivityPresentation = {
    title,
    host,
    href,
    provider: "Web",
    kind: search
      ? "search"
      : item.source === "netflix" || item.source === "imdb"
        ? "poster"
        : item.source === "youtube_history" ||
            (item.product.toLowerCase() === "youtube" &&
              /^(?:Assistiu|Watched)\b/i.test(item.detail))
          ? "video"
          : "web",
  };
  if (!url || !href || search) return base;
  const culture = culturalLink(href);
  if (culture) {
    const provider = culture.provider as Provider;
    return {
      ...base,
      href: culture.href,
      previewUrl: culture.href,
      automatic: true,
      provider,
      kind:
        provider === "YouTube" || provider === "Vimeo"
          ? "video"
          : provider === "Spotify"
            ? "music"
            : provider === "IMDb" || provider === "TMDB"
              ? "poster"
              : "post",
    };
  }
  // Never fetch account history or guess a film identity from a Netflix export title.
  if (
    host === "netflix.com" ||
    host === "myactivity.google.com" ||
    !canPreview(url)
  )
    return base;

  if (host === "github.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const [owner, repo, section] = parts;
    if (
      owner &&
      repo &&
      /^[\w.-]+$/.test(owner) &&
      /^[\w.-]+$/.test(repo) &&
      ![".", ".."].includes(repo)
    ) {
      const repository = owner + "/" + repo;
      const isFile = section === "blob" && parts.length > 4;
      const isFolder = section === "tree" && parts.length > 3;
      const isRepository = parts.length === 2;
      // One repository OG image serves file/tree visits without fetching private-looking paths.
      if (isRepository || isFile || isFolder) {
        return {
          ...base,
          kind: isFile ? "file" : isFolder ? "folder" : "repository",
          title: isFile || isFolder ? parts.at(-1)! : repository,
          context: isRepository
            ? undefined
            : repository + " · " + parts.slice(3).join("/"),
          previewUrl: "https://github.com/" + repository,
          automatic: true,
        };
      }
      if (
        [
          "issues",
          "pull",
          "commit",
          "releases",
          "discussions",
          "actions",
        ].includes(section || "")
      ) {
        return {
          ...base,
          kind: "code",
          context: repository,
          previewUrl: href,
          automatic: true,
        };
      }
    }
    return base;
  }

  // Public articles can be enriched automatically. Ambiguous links require a deliberate tap.
  return {
    ...base,
    previewUrl: href,
    automatic: url.pathname === "/" || publicPath.test(url.pathname),
  };
}
