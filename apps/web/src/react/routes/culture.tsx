import { validateFaithSearch } from "./faith-search";
import {
  createRoute,
  lazyRouteComponent,
  type AnyRootRoute,
} from "@tanstack/react-router";
export function cultureRoutes<T extends AnyRootRoute>(
  parent: T,
  options: {
    clientOnly?: boolean;
    faithComponent?: import("@tanstack/react-router").RouteComponent;
    acervoComponent?: import("@tanstack/react-router").RouteComponent;
  } = {},
) {
  const faith = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly && !options.faithComponent
      ? { ssr: false as const }
      : {}),
    path: "/faith",
    validateSearch: validateFaithSearch,
    component:
      options.faithComponent ??
      lazyRouteComponent(
        () => import("../../features/faith/pages/Faith"),
        "Faith",
      ),
  });
  const bibleSearch = (
    search: Record<string, unknown>,
  ): { edition?: string; immersive?: "1" } => ({
    edition:
      typeof search.edition === "string"
        ? search.edition.slice(0, 128)
        : undefined,
    immersive: String(search.immersive) === "1" ? "1" : undefined,
  });
  const bibleComponent = lazyRouteComponent(
    () => import("../../features/faith/pages/Bible"),
    "Bible",
  );
  const bible = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/fe/biblia",
    validateSearch: bibleSearch,
    component: bibleComponent,
  });
  const bibleBook = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/fe/biblia/$book",
    validateSearch: bibleSearch,
    component: bibleComponent,
  });
  const bibleChapter = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/fe/biblia/$book/$chapter",
    validateSearch: bibleSearch,
    component: bibleComponent,
  });
  const bibleVerse = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/fe/biblia/$book/$chapter/$verses",
    validateSearch: bibleSearch,
    component: bibleComponent,
  });
  const acervo = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly && !options.acervoComponent
      ? { ssr: false as const }
      : {}),
    path: "/acervo",
    component:
      options.acervoComponent ??
      lazyRouteComponent(
        () => import("../../features/acervo/pages/Acervo"),
        "Acervo",
      ),
  });
  const astro = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/astro",
    validateSearch: (
      search: Record<string, unknown>,
    ): {
      date?: string;
      time?: string;
      profile?: string;
      view?:
        | "sky"
        | "maps"
        | "lunar"
        | "compare"
        | "oracle"
        | "profile"
        | "library";
      atlasKind?:
        | "planet"
        | "sign"
        | "house"
        | "aspect"
        | "element"
        | "modality"
        | "axis"
        | "overview";
      atlasLabel?: string;
      houseSystem?: "whole";
      libraryQ?: string;
      atlasSection?:
        | "planets"
        | "houses"
        | "aspects"
        | "elements"
        | "signs"
        | "axes";
      chart?: string;
      compareMode?: "transit";
      compareFirst?: string;
      compareSecond?: string;
      hideAspects?: true;
      oracleEpoch?: "selected";
    } => ({
      compareMode: search.compareMode === "transit" ? "transit" : undefined,
      compareFirst:
        typeof search.compareFirst === "string"
          ? search.compareFirst.slice(0, 100)
          : undefined,
      compareSecond:
        typeof search.compareSecond === "string"
          ? search.compareSecond.slice(0, 100)
          : undefined,
      hideAspects: search.hideAspects === true ? true : undefined,
      atlasSection:
        search.atlasSection === "planets" ||
        search.atlasSection === "houses" ||
        search.atlasSection === "aspects" ||
        search.atlasSection === "elements" ||
        search.atlasSection === "signs" ||
        search.atlasSection === "axes"
          ? search.atlasSection
          : undefined,
      atlasKind:
        search.atlasKind === "planet" ||
        search.atlasKind === "sign" ||
        search.atlasKind === "house" ||
        search.atlasKind === "aspect" ||
        search.atlasKind === "element" ||
        search.atlasKind === "modality" ||
        search.atlasKind === "axis" ||
        search.atlasKind === "overview"
          ? search.atlasKind
          : undefined,
      atlasLabel:
        typeof search.atlasLabel === "string"
          ? search.atlasLabel.slice(0, 100)
          : undefined,
      houseSystem: search.houseSystem === "whole" ? "whole" : undefined,
      libraryQ:
        typeof search.libraryQ === "string"
          ? search.libraryQ.slice(0, 200)
          : undefined,
      oracleEpoch: search.oracleEpoch === "selected" ? "selected" : undefined,
      view:
        search.view === "sky" ||
        search.view === "maps" ||
        search.view === "lunar" ||
        search.view === "compare" ||
        search.view === "oracle" ||
        search.view === "profile" ||
        search.view === "library"
          ? search.view
          : undefined,
      chart:
        typeof search.chart === "string"
          ? search.chart.slice(0, 100)
          : undefined,
      profile: typeof search.profile === "string" ? search.profile : undefined,
      date:
        typeof search.date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(search.date)
          ? search.date
          : undefined,
      time:
        typeof search.time === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(search.time)
          ? search.time
          : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/astro/pages/Astro"),
      "Astro",
    ),
  });
  const herbarium = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/herbarium",
    validateSearch: (
      search: Record<string, unknown>,
    ): { q?: string; kind?: string; favorites?: boolean } => ({
      q: typeof search.q === "string" ? search.q.slice(0, 500) : undefined,
      kind: typeof search.kind === "string" ? search.kind : undefined,
      favorites: search.favorites === true ? true : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/herbarium/pages/Herbarium"),
      "Herbarium",
    ),
  });
  const mood = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/mood",
    validateSearch: (
      search: Record<string, unknown>,
    ): { month?: string; day?: string } => ({
      month:
        typeof search.month === "string" &&
        /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month)
          ? search.month
          : undefined,
      day:
        typeof search.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(search.day)
          ? search.day
          : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/mood/pages/Mood"),
      "Mood",
    ),
  });
  const insights = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/insights",
    validateSearch: (
      search: Record<string, unknown>,
    ): {
      tab?: "music";
      provider?: "spotify" | "lastfm" | "musicbrainz" | "essentia";
      mq?: string;
      hlimit?: number;
      hq?: string;
      htrack?: string;
      hmin?: number;
      hmax?: number;
      henergy?: number;
      hcoverage?: "known" | "missing";
      artist?: string;
      track?: string;
      from?: string;
      to?: string;
      bpm?: string;
      mood?: string;
      weather?: string;
      season?: string;
      moonSign?: string;
      dimension?: string;
      limit?: number;
    } => ({
      tab: search.tab === "music" ? "music" : undefined,
      provider:
        search.provider === "spotify" ||
        search.provider === "lastfm" ||
        search.provider === "musicbrainz" ||
        search.provider === "essentia"
          ? search.provider
          : undefined,
      mq: typeof search.mq === "string" ? search.mq.slice(0, 500) : undefined,
      hlimit:
        typeof search.hlimit === "number" &&
        Number.isInteger(search.hlimit) &&
        search.hlimit >= 30 &&
        search.hlimit <= 3000
          ? search.hlimit
          : undefined,
      hq: typeof search.hq === "string" ? search.hq.slice(0, 300) : undefined,
      htrack:
        typeof search.htrack === "string"
          ? search.htrack.slice(0, 300)
          : undefined,
      hmin:
        typeof search.hmin === "number" && search.hmin > 0 && search.hmin <= 500
          ? search.hmin
          : undefined,
      hmax:
        typeof search.hmax === "number" && search.hmax > 0 && search.hmax <= 500
          ? search.hmax
          : undefined,
      henergy:
        typeof search.henergy === "number" &&
        search.henergy >= 0 &&
        search.henergy <= 1
          ? search.henergy
          : undefined,
      hcoverage:
        search.hcoverage === "known" || search.hcoverage === "missing"
          ? search.hcoverage
          : undefined,
      artist:
        typeof search.artist === "string"
          ? search.artist.slice(0, 500)
          : undefined,
      track:
        typeof search.track === "string"
          ? search.track.slice(0, 500)
          : undefined,
      from:
        typeof search.from === "string" ? search.from.slice(0, 500) : undefined,
      to: typeof search.to === "string" ? search.to.slice(0, 500) : undefined,
      bpm:
        typeof search.bpm === "string" ? search.bpm.slice(0, 500) : undefined,
      mood:
        typeof search.mood === "string" ? search.mood.slice(0, 500) : undefined,
      weather:
        typeof search.weather === "string"
          ? search.weather.slice(0, 500)
          : undefined,
      season:
        typeof search.season === "string"
          ? search.season.slice(0, 500)
          : undefined,
      moonSign:
        typeof search.moonSign === "string"
          ? search.moonSign.slice(0, 500)
          : undefined,
      dimension:
        typeof search.dimension === "string"
          ? search.dimension.slice(0, 500)
          : undefined,
      limit:
        typeof search.limit === "number" &&
        Number.isInteger(search.limit) &&
        search.limit >= 30 &&
        search.limit <= 3000
          ? search.limit
          : undefined,
    }),
    component: lazyRouteComponent(
      () => import("../../features/insights/pages/Insights"),
      "Insights",
    ),
  });

  const track = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/media/track/$id",
    loader: ({ params, abortController }) =>
      import("../../features/media/track-data").then(({ loadTrack }) =>
        loadTrack(params.id, abortController.signal),
      ),
    component: lazyRouteComponent(
      () => import("../../features/media/TrackDetail"),
      "TrackDetail",
    ),
  });

  const spotifyMedia = createRoute({
    getParentRoute: () => parent,
    ...(options.clientOnly ? { ssr: false as const } : {}),
    path: "/media/$kind/$id",
    loader: ({ params, abortController }) =>
      import("../../features/media/spotify-media-data").then(({ loadSpotifyMedia }) =>
        loadSpotifyMedia(params.kind, params.id, abortController.signal),
      ),
    component: lazyRouteComponent(
      () => import("../../features/media/SpotifyMediaDetail"),
      "SpotifyMediaDetail",
    ),
  });

  return [
    track,
    spotifyMedia,
    faith,
    bible,
    bibleBook,
    bibleChapter,
    bibleVerse,
    acervo,
    astro,
    herbarium,
    mood,
    insights,
  ] as const;
}
