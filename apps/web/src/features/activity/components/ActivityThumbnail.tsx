import { useEffect, useState } from "react";
import {
  FileCode,
  Film,
  Folder,
  GitBranch,
  Globe,
  MessageCircle,
  Music2,
  Play,
  Search,
} from "lucide-react";
import type { ActivityPresentation } from "../lib/presentation";

const icons = {
  repository: GitBranch,
  file: FileCode,
  folder: Folder,
  code: GitBranch,
  video: Play,
  music: Music2,
  poster: Film,
  search: Search,
  post: MessageCircle,
  web: Globe,
};

export function ActivityThumbnail({
  kind,
  wide = false,
  image,
  loading,
  icon,
  imageAsset,
  iconAsset,
}: {
  kind: ActivityPresentation["kind"];
  wide?: boolean;
  image?: Blob;
  loading: boolean;
  icon?: Blob;
  imageAsset?: string;
  iconAsset?: string;
}) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!image) {
      setSrc("");
      return;
    }
    const objectUrl = URL.createObjectURL(image);
    setSrc(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [image]);

  const [failedRemote, setFailedRemote] = useState("");
  const remote =
    navigator.onLine && imageAsset ? imageAsset + "?preset=preview" : "";
  const source = remote && failedRemote !== remote ? remote : src;
  const Icon = icons[kind];
  const [failedIcon, setFailedIcon] = useState("");
  const [favicon, setFavicon] = useState("");
  useEffect(() => {
    if (!icon) {
      setFavicon("");
      return;
    }
    const url = URL.createObjectURL(icon);
    setFavicon(url);
    return () => URL.revokeObjectURL(url);
  }, [icon]);
  const size = wide
    ? "aspect-video w-full"
    : kind === "poster"
      ? "aspect-[2/3] w-20 sm:w-24"
      : kind === "music"
        ? "aspect-square w-24 sm:w-28"
        : "aspect-[5/4] w-[90px] sm:w-32";
  const remoteIcon =
    navigator.onLine && iconAsset ? iconAsset + "?preset=favicon" : "";
  const iconSource =
    remoteIcon && failedIcon !== remoteIcon ? remoteIcon : favicon;
  if (!source && !loading && !wide) {
    return (
      <span
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"
        aria-hidden="true"
      >
        {iconSource && failedIcon !== iconSource ? (
          <img
            src={iconSource}
            alt=""
            loading="eager"
            referrerPolicy="no-referrer"
            onError={() => setFailedIcon(iconSource)}
            className="size-6 object-contain"
          />
        ) : (
          <Icon className="size-5" />
        )}
      </span>
    );
  }

  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-muted ${size}`}
    >
      {source ? (
        <img
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => {
            if (source === remote) setFailedRemote(remote);
            else setSrc("");
          }}
          className={`size-full ${kind === "poster" || kind === "video" ? "object-contain" : "object-cover"}`}
        />
      ) : (
        <Icon
          className="size-5 animate-pulse text-muted-foreground motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {source && kind === "video" && (
        <span
          className="absolute inset-0 grid place-items-center"
          aria-hidden="true"
        >
          <span className="grid size-8 place-items-center rounded-full bg-black/65 text-white">
            <Play className="size-4 fill-current" />
          </span>
        </span>
      )}
    </span>
  );
}
