import { lazyWithPreload } from "./lazy-with-preload";
import type { GardenBlock } from "./schema";

const OverviewWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./overview/OverviewWidget")).OverviewWidget,
}));
export const OverviewWidget = OverviewWidgetModule.Component;

const TerminalWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./TerminalWidget")).TerminalWidget,
}));
export const TerminalWidget = TerminalWidgetModule.Component;

const DashboardWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./DashboardWidget")).DashboardWidget,
}));
export const DashboardWidget = DashboardWidgetModule.Component;

const FlowchartWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./FlowchartWidget")).FlowchartWidget,
}));
export const FlowchartWidget = FlowchartWidgetModule.Component;

const ChartModule = lazyWithPreload(async () => ({
  default: (await import("./Chart")).Chart,
}));
export const Chart = ChartModule.Component;

const CalendarModule = lazyWithPreload(async () => ({
  default: (await import("./Calendar")).Calendar,
}));
export const Calendar = CalendarModule.Component;

const CodeWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./CodeWidget")).CodeWidget,
}));
export const CodeWidget = CodeWidgetModule.Component;

const GalleryWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./GalleryWidget")).GalleryWidget,
}));
export const GalleryWidget = GalleryWidgetModule.Component;

const ProjectStatusWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./ProjectStatusWidget")).ProjectStatusWidget,
}));
export const ProjectStatusWidget = ProjectStatusWidgetModule.Component;

const MusicWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./MusicWidget")).MusicWidget,
}));
export const MusicWidget = MusicWidgetModule.Component;

const TimelineWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./TimelineWidget")).TimelineWidget,
}));
export const TimelineWidget = TimelineWidgetModule.Component;

const DiagramWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./DiagramWidget")).DiagramWidget,
}));
export const DiagramWidget = DiagramWidgetModule.Component;

const ProjectBoardWidgetModule = lazyWithPreload(async () => ({
  default: (await import("./ProjectBoardWidget")).ProjectBoardWidget,
}));
export const ProjectBoardWidget = ProjectBoardWidgetModule.Component;

const MusicTrackCardModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicTrackCard")).MusicTrackCard,
}));
export const MusicTrackCard = MusicTrackCardModule.Component;

const MusicStatsGridModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicStatsGrid")).MusicStatsGrid,
}));
export const MusicStatsGrid = MusicStatsGridModule.Component;

const ListeningHeatmapModule = lazyWithPreload(async () => ({
  default: (await import("./music/ListeningHeatmap")).ListeningHeatmap,
}));
export const ListeningHeatmap = ListeningHeatmapModule.Component;

const ListeningHistoryModule = lazyWithPreload(async () => ({
  default: (await import("./music/ListeningHistory")).ListeningHistory,
}));
export const ListeningHistory = ListeningHistoryModule.Component;

const MusicDNAModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicDNA")).MusicDNA,
}));
export const MusicDNA = MusicDNAModule.Component;

const MoodScatterModule = lazyWithPreload(async () => ({
  default: (await import("./music/MoodScatter")).MoodScatter,
}));
export const MoodScatter = MoodScatterModule.Component;

const MoodTimelineModule = lazyWithPreload(async () => ({
  default: (await import("./music/MoodTimeline")).MoodTimeline,
}));
export const MoodTimeline = MoodTimelineModule.Component;

const MusicRelationsModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicRelations")).MusicRelations,
}));
export const MusicRelations = MusicRelationsModule.Component;

const MusicLocationMapModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicLocationMap")).MusicLocationMap,
}));
export const MusicLocationMap = MusicLocationMapModule.Component;

const MusicSessionTimelineModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicSessionTimeline")).MusicSessionTimeline,
}));
export const MusicSessionTimeline = MusicSessionTimelineModule.Component;

const MusicTopAlbumsModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicTopAlbums")).MusicTopAlbums,
}));
export const MusicTopAlbums = MusicTopAlbumsModule.Component;

const MusicEnrichmentProgressModule = lazyWithPreload(async () => ({
  default: (await import("./music/MusicEnrichmentProgress"))
    .MusicEnrichmentProgress,
}));
export const MusicEnrichmentProgress = MusicEnrichmentProgressModule.Component;

const preloaders: Partial<Record<GardenBlock["type"], () => Promise<unknown>>> =
  {
    "music-track-card": MusicTrackCardModule.preload,
    "music-stats-grid": MusicStatsGridModule.preload,
    "listening-heatmap": ListeningHeatmapModule.preload,
    "listening-history": ListeningHistoryModule.preload,
    "music-dna": MusicDNAModule.preload,
    "mood-scatter": MoodScatterModule.preload,
    "mood-timeline": MoodTimelineModule.preload,
    "music-relations": MusicRelationsModule.preload,
    "music-location-map": MusicLocationMapModule.preload,
    "music-session-timeline": MusicSessionTimelineModule.preload,
    "music-top-albums": MusicTopAlbumsModule.preload,
    "music-enrichment-progress": MusicEnrichmentProgressModule.preload,
    overview: OverviewWidgetModule.preload,
    terminal: TerminalWidgetModule.preload,
    dashboard: DashboardWidgetModule.preload,
    flowchart: FlowchartWidgetModule.preload,
    chart: ChartModule.preload,
    calendar: CalendarModule.preload,
    code: CodeWidgetModule.preload,
    gallery: GalleryWidgetModule.preload,
    "project-status": ProjectStatusWidgetModule.preload,
    music: MusicWidgetModule.preload,
    timeline: TimelineWidgetModule.preload,
    diagram: DiagramWidgetModule.preload,
    "project-board": ProjectBoardWidgetModule.preload,
  };

export function preloadGardenWidget(type: GardenBlock["type"]) {
  void preloaders[type]?.().catch(() => {
    // Speculative loading must not produce unhandled rejections.
  });
}
