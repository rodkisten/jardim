import { lazyWithPreload } from './lazy-with-preload';
import type { GardenBlock } from './schema';

const OverviewWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./overview/OverviewWidget')).OverviewWidget,
}));
export const OverviewWidget = OverviewWidgetModule.Component;

const TerminalWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./TerminalWidget')).TerminalWidget,
}));
export const TerminalWidget = TerminalWidgetModule.Component;

const DashboardWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./DashboardWidget')).DashboardWidget,
}));
export const DashboardWidget = DashboardWidgetModule.Component;

const FlowchartWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./FlowchartWidget')).FlowchartWidget,
}));
export const FlowchartWidget = FlowchartWidgetModule.Component;

const ChartModule = lazyWithPreload(async () => ({
  default: (await import('./Chart')).Chart,
}));
export const Chart = ChartModule.Component;

const CalendarModule = lazyWithPreload(async () => ({
  default: (await import('./Calendar')).Calendar,
}));
export const Calendar = CalendarModule.Component;

const CodeWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./CodeWidget')).CodeWidget,
}));
export const CodeWidget = CodeWidgetModule.Component;

const GalleryWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./GalleryWidget')).GalleryWidget,
}));
export const GalleryWidget = GalleryWidgetModule.Component;

const ProjectStatusWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./ProjectStatusWidget')).ProjectStatusWidget,
}));
export const ProjectStatusWidget = ProjectStatusWidgetModule.Component;

const MusicWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./MusicWidget')).MusicWidget,
}));
export const MusicWidget = MusicWidgetModule.Component;

const TimelineWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./TimelineWidget')).TimelineWidget,
}));
export const TimelineWidget = TimelineWidgetModule.Component;

const DiagramWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./DiagramWidget')).DiagramWidget,
}));
export const DiagramWidget = DiagramWidgetModule.Component;

const ProjectBoardWidgetModule = lazyWithPreload(async () => ({
  default: (await import('./ProjectBoardWidget')).ProjectBoardWidget,
}));
export const ProjectBoardWidget = ProjectBoardWidgetModule.Component;

const preloaders: Partial<Record<GardenBlock['type'], () => Promise<unknown>>> = {
  overview: OverviewWidgetModule.preload,
  terminal: TerminalWidgetModule.preload,
  dashboard: DashboardWidgetModule.preload,
  flowchart: FlowchartWidgetModule.preload,
  chart: ChartModule.preload,
  calendar: CalendarModule.preload,
  code: CodeWidgetModule.preload,
  gallery: GalleryWidgetModule.preload,
  'project-status': ProjectStatusWidgetModule.preload,
  music: MusicWidgetModule.preload,
  timeline: TimelineWidgetModule.preload,
  diagram: DiagramWidgetModule.preload,
  'project-board': ProjectBoardWidgetModule.preload,
};

export function preloadGardenWidget(type: GardenBlock['type']) {
  void preloaders[type]?.().catch(() => {
    // Speculative loading must not produce unhandled rejections.
  });
}
