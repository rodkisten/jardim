import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import type { ActivityPresentation } from '../lib/presentation';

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
}: {
  kind: ActivityPresentation['kind'];
  wide?: boolean;
  image?: Blob;
  loading: boolean;
  icon?: Blob;
}) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!image) {
      setSrc('');
      return;
    }
    const objectUrl = URL.createObjectURL(image);
    setSrc(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [image]);

  const Icon = icons[kind];
  const [failedIcon, setFailedIcon] = useState('');
  const [favicon, setFavicon] = useState('');
  useEffect(() => {
    if (!icon) {
      setFavicon('');
      return;
    }
    const url = URL.createObjectURL(icon);
    setFavicon(url);
    return () => URL.revokeObjectURL(url);
  }, [icon]);
  const size = wide
    ? 'aspect-video w-full'
    : kind === 'poster'
      ? 'aspect-[2/3] w-20 sm:w-24'
      : kind === 'music'
        ? 'aspect-square w-24 sm:w-28'
        : 'aspect-video w-28 sm:w-40';
  if (!src && !loading) {
    return (
      <span
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground"
        aria-hidden="true"
      >
        {favicon && failedIcon !== favicon ? (
          <img
            src={favicon}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedIcon(favicon)}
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
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setSrc('')}
          className={`size-full ${kind === 'poster' ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <Icon
          className="size-5 animate-pulse text-muted-foreground motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {src && kind === 'video' && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
          <span className="grid size-8 place-items-center rounded-full bg-black/65 text-white">
            <Play className="size-4 fill-current" />
          </span>
        </span>
      )}
    </span>
  );
}
