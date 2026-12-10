import { lazy, Suspense } from 'react';
const MusicTrackCard = lazy(() =>
  import('./music/MusicTrackCard').then((module) => ({ default: module.MusicTrackCard })),
);
const MusicStatsGrid = lazy(() =>
  import('./music/MusicStatsGrid').then((module) => ({ default: module.MusicStatsGrid })),
);
const ListeningHeatmap = lazy(() =>
  import('./music/ListeningHeatmap').then((module) => ({ default: module.ListeningHeatmap })),
);
const ListeningHistory = lazy(() =>
  import('./music/ListeningHistory').then((module) => ({ default: module.ListeningHistory })),
);
const MusicDNA = lazy(() =>
  import('./music/MusicDNA').then((module) => ({ default: module.MusicDNA })),
);
const MoodScatter = lazy(() =>
  import('./music/MoodScatter').then((module) => ({ default: module.MoodScatter })),
);
const MoodTimeline = lazy(() =>
  import('./music/MoodTimeline').then((module) => ({ default: module.MoodTimeline })),
);
const MusicRelations = lazy(() =>
  import('./music/MusicRelations').then((module) => ({ default: module.MusicRelations })),
);
const MusicLocationMap = lazy(() =>
  import('./music/MusicLocationMap').then((module) => ({ default: module.MusicLocationMap })),
);
const MusicSessionTimeline = lazy(() =>
  import('./music/MusicSessionTimeline').then((module) => ({
    default: module.MusicSessionTimeline,
  })),
);
const MusicTopAlbums = lazy(() =>
  import('./music/MusicTopAlbums').then((module) => ({ default: module.MusicTopAlbums })),
);
const MusicEnrichmentProgress = lazy(() =>
  import('./music/MusicEnrichmentProgress').then((module) => ({
    default: module.MusicEnrichmentProgress,
  })),
);
import { OverviewWidget } from './overview/OverviewWidget';
import type { GardenBlock } from './schema';
import { SparklineWidget } from './SparklineWidget';
import { GaugeWidget } from './GaugeWidget';
import { SliderWidget } from './SliderWidget';
import { TerminalWidget } from './TerminalWidget';
import { PipelineWidget } from './PipelineWidget';
import { FlashcardsWidget } from './FlashcardsWidget';
import { CalculatorWidget } from './CalculatorWidget';
import { TimerWidget } from './TimerWidget';
import { DashboardWidget } from './DashboardWidget';
import { FlowchartWidget } from './FlowchartWidget';
import { Metric } from './Metric';
import { Chart } from './Chart';
import { Interactive } from './Interactive';
import { Tabs } from './Tabs';
import { Calendar } from './Calendar';
import { CodeWidget } from './CodeWidget';
import { CalloutWidget } from './CalloutWidget';
import { GalleryWidget } from './GalleryWidget';
import { TableWidget } from './TableWidget';
import { ProgressWidget } from './ProgressWidget';
import { AccordionWidget } from './AccordionWidget';
import { ProjectStatusWidget } from './ProjectStatusWidget';
import { MusicWidget } from './MusicWidget';
import { TimelineWidget } from './TimelineWidget';
import { GridWidget } from './GridWidget';
import { ReflectionWidget } from './ReflectionWidget';
import { DiagramWidget } from './DiagramWidget';
import { LinksWidget } from './LinksWidget';
import { ProjectBoardWidget } from './ProjectBoardWidget';
export function RenderBlock({ block, scope }: { block: GardenBlock; scope?: string }) {
  switch (block.type) {
    case 'music-track-card':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicTrackCard block={block} />
        </Suspense>
      );
    case 'music-stats-grid':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicStatsGrid block={block} />
        </Suspense>
      );
    case 'listening-heatmap':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <ListeningHeatmap block={block} />
        </Suspense>
      );
    case 'listening-history':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <ListeningHistory block={block} />
        </Suspense>
      );
    case 'music-dna':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicDNA block={block} />
        </Suspense>
      );
    case 'mood-scatter':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MoodScatter block={block} />
        </Suspense>
      );
    case 'mood-timeline':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MoodTimeline block={block} />
        </Suspense>
      );
    case 'music-relations':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicRelations block={block} />
        </Suspense>
      );
    case 'music-location-map':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicLocationMap block={block} />
        </Suspense>
      );
    case 'music-session-timeline':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicSessionTimeline block={block} />
        </Suspense>
      );
    case 'music-top-albums':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicTopAlbums block={block} />
        </Suspense>
      );
    case 'music-enrichment-progress':
      return (
        <Suspense fallback={<p role="status">Carregando…</p>}>
          <MusicEnrichmentProgress block={block} />
        </Suspense>
      );
    case 'overview':
      return <OverviewWidget block={block} />;
    case 'project-board':
      return <ProjectBoardWidget block={block} />;
    case 'links':
      return <LinksWidget block={block} />;
    case 'diagram':
      return <DiagramWidget block={block} />;
    case 'sparkline':
      return <SparklineWidget block={block} />;
    case 'gauge':
      return <GaugeWidget block={block} />;
    case 'slider':
      return <SliderWidget key={JSON.stringify(block)} block={block} />;
    case 'terminal':
      return <TerminalWidget block={block} />;
    case 'pipeline':
      return <PipelineWidget block={block} />;
    case 'flashcards':
      return <FlashcardsWidget key={JSON.stringify(block)} block={block} />;
    case 'calculator':
      return <CalculatorWidget key={JSON.stringify(block)} block={block} />;
    case 'timer':
      return <TimerWidget key={JSON.stringify(block)} block={block} />;
    case 'dashboard':
      return <DashboardWidget block={block} />;
    case 'flowchart':
      return <FlowchartWidget block={block} />;
    case 'metric':
      return <Metric block={block} />;
    case 'reflection':
      return <ReflectionWidget block={block} />;
    case 'grid':
      return <GridWidget block={block} />;
    case 'checklist':
    case 'counter':
    case 'form':
      return <Interactive block={block} scope={scope} />;
    case 'chart':
      return <Chart block={block} />;
    case 'tabs':
      return <Tabs block={block} />;
    case 'calendar':
      return <Calendar block={block} />;
    case 'timeline':
      return <TimelineWidget block={block} />;
    case 'music':
      return <MusicWidget block={block} />;
    case 'project-status':
      return <ProjectStatusWidget block={block} />;
    case 'accordion':
      return <AccordionWidget block={block} />;
    case 'progress':
      return <ProgressWidget block={block} />;
    case 'table':
      return <TableWidget block={block} />;
    case 'gallery':
      return <GalleryWidget block={block} />;
    case 'callout':
      return <CalloutWidget block={block} />;
    case 'code':
      return <CodeWidget block={block} />;
  }
}
