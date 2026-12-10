import { createElement, lazy, type ComponentType, type ComponentProps } from 'react';
import type { GardenBlock } from './schema';

function lazyWithPreload<T extends ComponentType<never>>(load: () => Promise<{ default: T }>) {
  let pending: Promise<{ default: T }> | undefined;
  const loadWithRetry = async () => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await load();
      } catch (error) {
        if (attempt >= 2) throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
      }
    }
  };
  let current = lazy(preload);
  function preload() {
    return (pending ??= loadWithRetry().catch((error: unknown) => {
      pending = undefined;
      current = lazy(preload);
      throw error;
    }));
  }
  function Component(props: ComponentProps<T>) {
    return createElement(current as ComponentType<ComponentProps<T>>, props);
  }
  return { Component, preload };
}

const OverviewWidgetModule = lazyWithPreload(() => import('./overview/OverviewWidget').then((module) => ({ default: module.OverviewWidget })));
export const OverviewWidget = OverviewWidgetModule.Component;

const TerminalWidgetModule = lazyWithPreload(() => import('./TerminalWidget').then((module) => ({ default: module.TerminalWidget })));
export const TerminalWidget = TerminalWidgetModule.Component;

const DashboardWidgetModule = lazyWithPreload(() => import('./DashboardWidget').then((module) => ({ default: module.DashboardWidget })));
export const DashboardWidget = DashboardWidgetModule.Component;

const FlowchartWidgetModule = lazyWithPreload(() => import('./FlowchartWidget').then((module) => ({ default: module.FlowchartWidget })));
export const FlowchartWidget = FlowchartWidgetModule.Component;

const ChartModule = lazyWithPreload(() => import('./Chart').then((module) => ({ default: module.Chart })));
export const Chart = ChartModule.Component;

const CalendarModule = lazyWithPreload(() => import('./Calendar').then((module) => ({ default: module.Calendar })));
export const Calendar = CalendarModule.Component;

const CodeWidgetModule = lazyWithPreload(() => import('./CodeWidget').then((module) => ({ default: module.CodeWidget })));
export const CodeWidget = CodeWidgetModule.Component;

const GalleryWidgetModule = lazyWithPreload(() => import('./GalleryWidget').then((module) => ({ default: module.GalleryWidget })));
export const GalleryWidget = GalleryWidgetModule.Component;

const ProjectStatusWidgetModule = lazyWithPreload(() => import('./ProjectStatusWidget').then((module) => ({ default: module.ProjectStatusWidget })));
export const ProjectStatusWidget = ProjectStatusWidgetModule.Component;

const MusicWidgetModule = lazyWithPreload(() => import('./MusicWidget').then((module) => ({ default: module.MusicWidget })));
export const MusicWidget = MusicWidgetModule.Component;

const TimelineWidgetModule = lazyWithPreload(() => import('./TimelineWidget').then((module) => ({ default: module.TimelineWidget })));
export const TimelineWidget = TimelineWidgetModule.Component;

const DiagramWidgetModule = lazyWithPreload(() => import('./DiagramWidget').then((module) => ({ default: module.DiagramWidget })));
export const DiagramWidget = DiagramWidgetModule.Component;

const ProjectBoardWidgetModule = lazyWithPreload(() => import('./ProjectBoardWidget').then((module) => ({ default: module.ProjectBoardWidget })));
export const ProjectBoardWidget = ProjectBoardWidgetModule.Component;

const preloaders: Partial<Record<GardenBlock['type'], () => Promise<unknown>>> = {
  'overview': OverviewWidgetModule.preload,
  'terminal': TerminalWidgetModule.preload,
  'dashboard': DashboardWidgetModule.preload,
  'flowchart': FlowchartWidgetModule.preload,
  'chart': ChartModule.preload,
  'calendar': CalendarModule.preload,
  'code': CodeWidgetModule.preload,
  'gallery': GalleryWidgetModule.preload,
  'project-status': ProjectStatusWidgetModule.preload,
  'music': MusicWidgetModule.preload,
  'timeline': TimelineWidgetModule.preload,
  'diagram': DiagramWidgetModule.preload,
  'project-board': ProjectBoardWidgetModule.preload,
};

export function preloadGardenWidget(type: GardenBlock['type']) {
  void preloaders[type]?.().catch(() => {
    // Speculative loading must not produce unhandled rejections.
  });
}
