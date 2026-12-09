import { lazy } from 'react';

export const OverviewWidget = lazy(() => import('./overview/OverviewWidget').then((module) => ({ default: module.OverviewWidget })));
export const TerminalWidget = lazy(() => import('./TerminalWidget').then((module) => ({ default: module.TerminalWidget })));
export const DashboardWidget = lazy(() => import('./DashboardWidget').then((module) => ({ default: module.DashboardWidget })));
export const FlowchartWidget = lazy(() => import('./FlowchartWidget').then((module) => ({ default: module.FlowchartWidget })));
export const Chart = lazy(() => import('./Chart').then((module) => ({ default: module.Chart })));
export const Calendar = lazy(() => import('./Calendar').then((module) => ({ default: module.Calendar })));
export const CodeWidget = lazy(() => import('./CodeWidget').then((module) => ({ default: module.CodeWidget })));
export const GalleryWidget = lazy(() => import('./GalleryWidget').then((module) => ({ default: module.GalleryWidget })));
export const ProjectStatusWidget = lazy(() => import('./ProjectStatusWidget').then((module) => ({ default: module.ProjectStatusWidget })));
export const MusicWidget = lazy(() => import('./MusicWidget').then((module) => ({ default: module.MusicWidget })));
export const TimelineWidget = lazy(() => import('./TimelineWidget').then((module) => ({ default: module.TimelineWidget })));
export const DiagramWidget = lazy(() => import('./DiagramWidget').then((module) => ({ default: module.DiagramWidget })));
export const ProjectBoardWidget = lazy(() => import('./ProjectBoardWidget').then((module) => ({ default: module.ProjectBoardWidget })));
