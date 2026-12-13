import "../../../components/ui/surface-shapes.css";
import { MemoryCardHeader } from "./memory-card/MemoryCardHeader";
import { MemoryCardBody } from "./memory-card/MemoryCardBody";
import { MemoryCardFooter } from "./memory-card/MemoryCardFooter";
import type { TimelineSearch } from "../../../utils/timeline-context";
import { timelineKind } from "../../../utils/timeline-presentation";
import {
  memoryTransitionName,
  memoryTransitionEnabled,
} from "../../../utils/memory-transition";
import { culturalLink } from "../../../utils/cultural-link";
import {
  hasGardenMarkdown,
  markdownMediaIds,
} from "../../../utils/markdown-engine";
import { useEffect, useMemo, useRef, useState } from "react";
import { timelineAtmosphere } from "../../garden-ui/timeline-atmosphere";
import "../../garden-ui/garden-ui.css";
import { enqueueRoutePreload } from "../../../utils/route-preload-queue";
import { extractLinks } from "../../../utils/link-preview";
import { Link, useRouter } from "@tanstack/react-router";
import { attachmentIds } from "../../../utils/attachments";
import { ArrowUpRight } from "lucide-react";
import { Card, CardContent } from "@rodkisten/girassol/react";
import type { Memory } from "@rodkisten/jardim-contracts";

export function MemoryCard({
  memory,
  context,
  compact = false,
  album = false,
  timeline = false,
}: {
  memory: Memory;
  context?: TimelineSearch;
  compact?: boolean;
  album?: boolean;
  timeline?: boolean;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const titleRef = useRef<HTMLAnchorElement>(null);
  const router = useRouter();
  useEffect(() => {
    const target = titleRef.current;
    if (!timeline || !target || typeof IntersectionObserver === "undefined")
      return;
    let cancel = () => {};
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        cancel = enqueueRoutePreload(JSON.stringify([memory.id, context]), () =>
          router.preloadRoute({
            to: "/memories/$id",
            params: { id: memory.id },
            search: { context },
          }),
        );
      },
      { rootMargin: "120px", threshold: 0 },
    );
    observer.observe(target);
    return () => {
      observer.disconnect();
      cancel();
    };
  }, [router, memory.id, context, timeline]);
  const kind = timelineKind(memory);
  const body = memory.body.replace(/\[anexo:[^\]]+\]/g, "").trim();
  const markdownIds = markdownMediaIds(memory.body);
  const attachments = [
    ...new Set([...attachmentIds(memory.body), ...markdownIds]),
  ];
  const links = extractLinks(body);
  const spotify = links.find(
    (link) => culturalLink(link)?.provider === "Spotify",
  );
  const structured =
    !!memory.richDocument?.content?.length ||
    hasGardenMarkdown(memory.body) ||
    markdownIds.length > 0;
  const atmosphere = useMemo(
    () => timelineAtmosphere(memory.body, !compact && !album),
    [compact, album, memory.body],
  );
  const excerpt = body.replace(/https?:\/\/[^\s<>]+/g, "").trim();
  return (
    <Card
      style={atmosphere}
      data-garden-atmosphere={atmosphere ? "true" : undefined}
      className={
        compact
          ? "min-w-0 gap-0 rounded-none border-0 bg-transparent py-2 shadow-none"
          : album
            ? "jardim-squircle min-w-0 gap-1 py-2 " +
              (kind === "note" ? "bg-muted/40" : "")
            : "jardim-squircle min-w-0 gap-2 border-border/60 py-3 shadow-none"
      }
    >
      <CardContent
        className={
          compact ? "space-y-1 px-1" : album ? "space-y-2 px-2" : "space-y-3"
        }
      >
        <MemoryCardHeader
          memory={memory}
          context={context}
          canPreview={
            !compact && !structured && links.some((link) => link !== spotify)
          }
          showPreview={showPreview}
          togglePreview={() => setShowPreview((old) => !old)}
        />
        {memory.title && (
          <h3
            className={
              compact
                ? "break-words text-sm font-medium"
                : album
                  ? "jardim-editorial break-words text-base"
                  : "jardim-editorial break-words text-lg"
            }
          >
            <Link
              ref={titleRef}
              aria-label={memory.title || "Abrir nota"}
              viewTransition={memoryTransitionEnabled()}
              className="flex items-start justify-between gap-2"
              to="/memories/$id"
              params={{ id: memory.id }}
              search={{ context }}
            >
              {memory.title && (
                <span
                  className="jardim-memory-transition-title"
                  style={{
                    viewTransitionName: memoryTransitionName(memory.id),
                  }}
                >
                  {memory.title}
                </span>
              )}
              <ArrowUpRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
            </Link>
          </h3>
        )}
        <MemoryCardBody
          {...{
            memory,
            compact,
            timeline,
            structured,
            spotify,
            excerpt,
            attachments,
            links,
            showPreview,
          }}
        />
        {!memory.title && (
          <Link
            ref={titleRef}
            to="/memories/$id"
            params={{ id: memory.id }}
            search={{ context }}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground"
          >
            Abrir nota <ArrowUpRight className="size-3" />
          </Link>
        )}
        <MemoryCardFooter
          memory={memory}
          context={context}
          compact={compact}
          attachments={attachments}
          links={links}
        />
      </CardContent>
    </Card>
  );
}
