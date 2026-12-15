import { DisplayDate } from "../components/DisplayDate";
import { createContext, useContext, useEffect, useRef, useId } from "react";
import { Popover } from "radix-ui";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import type { Memory } from "@rodkisten/jardim-contracts";
import { hashtagParts } from "../utils/hashtags";

export const HashtagMemories = createContext<ReadonlyMap<
  string,
  Memory[]
> | null>(null);
export function HashtagText({ text }: { text: string }) {
  const memories = useContext(HashtagMemories);
  if (!memories) return text;
  return hashtagParts(text).map((part, i) =>
    part.tag ? (
      <Hashtag key={i} tag={part.tag} label={part.value} index={memories} />
    ) : (
      part.value
    ),
  );
}
export function Hashtag({
  tag,
  label,
  index,
}: {
  tag: string;
  label: string;
  index: ReadonlyMap<string, Memory[]>;
}) {
  const navigate = useNavigate({ from: "/memories/$id" });
  const instance = useId();
  const { hashtag, hashtagInstance } = useSearch({ from: "/memories/$id" });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const origin = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const clear = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const open = hashtag === tag && hashtagInstance === instance;
  const related = open ? (index.get(tag) ?? []) : [];
  const explore = () => void navigate({ to: "/search", search: { tag } });
  return (
    <Popover.Root
      open={open}
      onOpenChange={(open) => {
        if (!held.current)
          void navigate({
            search: (old: Record<string, unknown>) =>
              open
                ? { ...old, hashtag: tag, hashtagInstance: instance }
                : old.hashtagInstance === instance
                  ? { ...old, hashtag: undefined, hashtagInstance: undefined }
                  : old,
            replace: true,
          });
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className="petalas-hashtag rounded-sm font-medium underline decoration-dotted underline-offset-4 focus-visible:outline-2"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            held.current = false;
            origin.current = { x: event.clientX, y: event.clientY };
            clear();
            timer.current = setTimeout(() => {
              held.current = true;
              explore();
            }, 500);
          }}
          onPointerMove={(event) => {
            if (
              Math.hypot(
                event.clientX - origin.current.x,
                event.clientY - origin.current.y,
              ) > 8
            )
              clear();
          }}
          onPointerUp={clear}
          onPointerCancel={clear}
          onPointerLeave={clear}
          onContextMenu={(event) => event.preventDefault()}
          onClick={(event) => {
            if (held.current) {
              event.preventDefault();
              held.current = false;
            }
          }}
        >
          {label}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-[min(320px,calc(100vw-24px))] rounded-xl border border-border bg-card p-3 text-card-foreground shadow-xl"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="jardim-editorial truncate text-lg">#{tag}</h2>
            <span className="shrink-0 text-xs text-muted-foreground">
              {related.length} memórias
            </span>
          </div>
          <div className="my-2 max-h-[40dvh] overflow-y-auto">
            {related.slice(0, 8).map((memory) => (
              <Link
                key={memory.id}
                to="/memories/$id"
                params={{ id: memory.id }}
                search={{}}
                className="block min-h-11 rounded-lg p-2 hover:bg-muted"
              >
                <span className="block truncate text-sm font-medium">
                  {memory.title}
                </span>
                <time className="text-xs text-muted-foreground">
                  {<DisplayDate value={memory.createdAt} />}
                </time>
              </Link>
            ))}
          </div>
          <Link
            to="/search"
            search={{ tag, view: "constellation" }}
            className="mb-2 flex min-h-11 items-center justify-center rounded-lg border border-border px-2 text-sm font-medium"
          >
            Ver constelação
          </Link>
          <Link
            to="/search"
            search={{ tag }}
            className="flex min-h-11 items-center justify-center rounded-lg bg-primary px-2 text-sm font-medium text-primary-foreground"
          >
            Explorar todas
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
