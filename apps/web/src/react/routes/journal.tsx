import {
  createRoute,
  lazyRouteComponent,
  useParams,
  type AnyRootRoute,
} from "@tanstack/react-router";
import {
  parseTimelineSearch,
  type TimelineSearch,
} from "../../utils/timeline-context";
import { normalizeTag } from "../../utils/hashtags";
import { parseAudioTarget } from "../../utils/audio-target";
import { Home } from "../../features/home/pages/Home";
export function journalRoutes<T extends AnyRootRoute>(
  parent: T,
  options: {
    clientOnly?: boolean;
    homeComponent?: import("@tanstack/react-router").RouteComponent;
    timelineComponent?: import("@tanstack/react-router").RouteComponent;
  } = {},
) {
  const home = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly && !options.homeComponent
      ? { ssr: false as const }
      : {}),
    path: "/",
    component: options.homeComponent ?? Home,
  });
  const timeline = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly && !options.timelineComponent
      ? { ssr: false as const }
      : {}),
    path: "/timeline",
    validateSearch: parseTimelineSearch,
    component:
      options.timelineComponent ??
      lazyRouteComponent(
        () => import("../../features/timeline/pages/Timeline"),
        "Timeline",
      ),
  });
  const diary = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/diary",
    component: lazyRouteComponent(
      () => import("../../features/diary/pages/Diary"),
      "Diary",
    ),
  });
  const capsules = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/capsules",
    validateSearch: (
      search: Record<string, unknown>,
    ): { month?: string; capsule?: string } => ({
      month:
        typeof search.month === "string" &&
        /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month)
          ? search.month
          : undefined,
      capsule: typeof search.capsule === "string" ? search.capsule : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/capsules/pages/Capsules"),
      "Capsules",
    ),
  });
  const search = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/search",
    validateSearch: (
      search: Record<string, unknown>,
    ): {
      q?: string;
      tag?: string;
      view?: "constellation";
      kind?:
        | "publication"
        | "image"
        | "audio"
        | "library"
        | "alexandria"
        | "bible";
    } => ({
      kind:
        search.kind === "publication" ||
        search.kind === "image" ||
        search.kind === "audio" ||
        search.kind === "library" ||
        search.kind === "alexandria" ||
        search.kind === "bible"
          ? search.kind
          : undefined,
      view: search.view === "constellation" ? "constellation" : undefined,
      tag: normalizeTag(search.tag),
      q: typeof search.q === "string" ? search.q.slice(0, 500) : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/search/pages/Search"),
      "SearchMemories",
    ),
  });
  const LazyMemoryDetail = lazyRouteComponent(
    () => import("../../features/memory/pages/MemoryDetail"),
    "MemoryDetail",
  );
  const detail = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/memories/$id",
    validateSearch: (
      search: Record<string, unknown>,
    ): {
      mode?: "edit" | "delete";
      context?: TimelineSearch;
      reader?: "focus" | "settings";
      hashtag?: string;
      hashtagInstance?: string;
      audioId?: string;
      audioStartMs?: number;
    } => ({
      ...parseAudioTarget(search),
      hashtag: normalizeTag(search.hashtag),
      hashtagInstance:
        typeof search.hashtagInstance === "string"
          ? search.hashtagInstance.slice(0, 120)
          : undefined,
      reader:
        search.reader === "focus" || search.reader === "settings"
          ? search.reader
          : undefined,
      context:
        search.context &&
        typeof search.context === "object" &&
        !Array.isArray(search.context)
          ? parseTimelineSearch(search.context as Record<string, unknown>)
          : undefined,
      mode:
        search.mode === "edit" || search.mode === "delete"
          ? search.mode
          : undefined,
    }),
    loader: () => LazyMemoryDetail.preload?.(),
    component: function MemoryDetailRoute() {
      return <LazyMemoryDetail id={useParams({ from: "/memories/$id" }).id} />;
    },
  });
  const conflicts = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/conflicts",
    component: lazyRouteComponent(
      () => import("../../features/conflicts/pages/Conflicts"),
      "Conflicts",
    ),
  });

  const studio = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/studio",
    component: lazyRouteComponent(
      () => import("../../features/studio/pages/Studio"),
      "Studio",
    ),
  });
  const LazyStudioDetail = lazyRouteComponent(
    () => import("../../features/studio/pages/StudioDetail"),
    "StudioDetail",
  );
  const studioDetail = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/studio/$id",
    component: function StudioDetailRoute() {
      return <LazyStudioDetail id={useParams({ from: "/studio/$id" }).id} />;
    },
  });
  const life = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/life",
    component: lazyRouteComponent(
      () => import("../../features/life/LifePage"),
      "LifePage",
    ),
  });
  return [
    life,
    home,
    timeline,
    diary,
    capsules,
    search,
    detail,
    conflicts,
    studio,
    studioDetail,
  ] as const;
}
