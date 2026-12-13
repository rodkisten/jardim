import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";

type TweetMedia = {
  type: "photo" | "video";
  url: string;
  poster?: string;
};

type Tweet = {
  id: string;
  url: string;
  text: string;
  name: string;
  username: string;
  avatar: string;
  createdAt: string;
  media: TweetMedia[];
  quote?: Tweet;
  edited?: boolean;
};

export function isTweetLink(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      ["x.com", "twitter.com", "www.x.com", "www.twitter.com", "mobile.twitter.com"].includes(url.hostname) &&
      /^\/(?:[A-Za-z0-9_]{1,15}\/status|i\/web\/status)\/\d{1,20}(?:\/(?:photo|video)\/[1-4])?\/?$/.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function cdn(value: unknown, host: string): value is string {
  try {
    if (typeof value !== "string") return false;
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === host && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

function parseTweet(value: unknown, depth = 0): Tweet | undefined {
  if (!value || typeof value !== "object") return undefined;
  const post = value as Partial<Tweet>;
  if (
    typeof post.id !== "string" || !/^\d{1,20}$/.test(post.id) ||
    typeof post.username !== "string" || !/^[A-Za-z0-9_]{1,15}$/.test(post.username) ||
    typeof post.name !== "string" || typeof post.text !== "string" ||
    typeof post.createdAt !== "string" || !Number.isFinite(Date.parse(post.createdAt)) ||
    !cdn(post.avatar, "pbs.twimg.com") || !Array.isArray(post.media)
  ) return undefined;
  const media = post.media.filter((item) =>
    item && ((item.type === "photo" && cdn(item.url, "pbs.twimg.com")) ||
    (item.type === "video" && cdn(item.url, "video.twimg.com") &&
      (!item.poster || cdn(item.poster, "pbs.twimg.com"))))
  ).slice(0, 4);
  return {
    id: post.id, username: post.username, name: post.name, text: post.text,
    url: "https://x.com/" + post.username + "/status/" + post.id,
    avatar: post.avatar, createdAt: post.createdAt, media,
    quote: depth === 0 ? parseTweet(post.quote, 1) : undefined,
    edited: post.edited === true,
  };
}

function TweetText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
      {text.split(/(https?:\/\/[^\s]+|@[A-Za-z0-9_]{1,15}|#[\p{L}\p{N}_]+)/gu).map((part, i) => {
        const href = part.startsWith("@")
          ? "https://x.com/" + part.slice(1)
          : part.startsWith("#")
            ? "https://x.com/search?q=" + encodeURIComponent(part)
            : /^https?:\/\//.test(part) ? part : undefined;
        return href ? <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">{part}</a> : part;
      })}
    </p>
  );
}

function TweetCard({ tweet }: { tweet: Tweet }) {
  const profile = "https://x.com/" + tweet.username;
  return (
    <article className="relative min-w-0 overflow-hidden rounded-xl border border-border bg-card p-3 font-sans text-card-foreground">
      <a href={tweet.url} target="_blank" rel="noopener noreferrer" aria-label="Abrir publicação no X" className="absolute inset-0" />
      <div className="pointer-events-none relative flex flex-col gap-3">
        <header className="flex items-center gap-2">
          <a href={profile} target="_blank" rel="noopener noreferrer" className="pointer-events-auto flex min-w-0 items-center gap-2 no-underline">
            <img src={tweet.avatar} alt="" referrerPolicy="no-referrer" className="size-10 shrink-0 rounded-full object-cover" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{tweet.name}</span>
              <span className="block truncate text-xs text-muted-foreground">@{tweet.username}</span>
            </span>
          </a>
          <span className="ml-auto text-xl" aria-label="X">𝕏</span>
        </header>
        <div className="pointer-events-auto"><TweetText text={tweet.text} /></div>
        {tweet.media.length > 0 && (
          <div className={"pointer-events-auto grid gap-1 overflow-hidden rounded-lg " + (tweet.media.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
            {tweet.media.map((item) => item.type === "photo" ? (
              <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">
                <img src={item.url} alt="Foto da publicação" referrerPolicy="no-referrer" className="max-h-96 w-full object-contain" />
              </a>
            ) : (
              <video key={item.url} src={item.url} poster={item.poster} controls playsInline preload="metadata" className="max-h-96 w-full rounded-lg bg-black" />
            ))}
          </div>
        )}
        {tweet.quote && <div className="pointer-events-auto"><TweetCard tweet={tweet.quote} /></div>}
        <footer className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <a href={tweet.url} target="_blank" rel="noopener noreferrer">
            <time dateTime={tweet.createdAt}>{new Date(tweet.createdAt).toLocaleString("pt-BR")}</time>
            {tweet.edited && " · Editado"}
          </a>
          <a href={tweet.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">Ver no X <ExternalLink className="size-3" /></a>
        </footer>
      </div>
    </article>
  );
}

export function GardenTweet({ value }: { value: string }) {
  const [state, setState] = useState<{ value: string; tweet?: Tweet }>();
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch("/v2/tweet-preview?url=" + encodeURIComponent(value), {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]),
          cache: "no-store",
        });
        const payload: unknown = response.ok ? await response.json() : null;
        const tweet =
          payload && typeof payload === "object" && "tweet" in payload
            ? parseTweet(payload.tweet)
            : undefined;
        if (!controller.signal.aborted) setState({ value, tweet });
      } catch {
        if (!controller.signal.aborted) setState({ value });
      }
    };
    void load();
    const interval = window.setInterval(() => { if (!document.hidden) void load(); }, 60_000);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, [value]);
  if (state?.value === value && state.tweet) return <TweetCard tweet={state.tweet} />;
  return (
    <a href={value} target="_blank" rel="noopener noreferrer"
      aria-busy={state?.value !== value}
      className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm no-underline">
      <span className="text-xl">𝕏</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">Publicação no X</span>
        <span className="block truncate text-xs text-muted-foreground">{state?.value === value ? "Preview indisponível · Abrir original" : "Carregando publicação…"}</span>
      </span>
      <ExternalLink className="size-4 shrink-0" />
    </a>
  );
}
