import { GitHubWidget } from "./GitHubWidget";
import { useGardenInline } from "./inline-editing";
import {
  OverviewWidget,
  ProjectBoardWidget,
  DiagramWidget,
  TerminalWidget,
  DashboardWidget,
  FlowchartWidget,
  Chart,
  Calendar,
  TimelineWidget,
  MusicWidget,
  ProjectStatusWidget,
  GalleryWidget,
  CodeWidget,
  MusicTrackCard,
  MusicStatsGrid,
  ListeningHeatmap,
  ListeningHistory,
  MusicDNA,
  MoodScatter,
  MoodTimeline,
  MusicRelations,
  MusicLocationMap,
  MusicSessionTimeline,
  MusicTopAlbums,
  MusicEnrichmentProgress,
} from "./lazy-widgets";
import { QuizWidget } from "./QuizWidget";
import { StudyCardWidget } from "./StudyCardWidget";
import { BibleReferenceWidget } from "./BibleReferenceWidget";
import type { GardenBlock } from "./schema";
import { SparklineWidget } from "./SparklineWidget";
import { GaugeWidget } from "./GaugeWidget";
import { SliderWidget } from "./SliderWidget";
import { PipelineWidget } from "./PipelineWidget";
import { FlashcardsWidget } from "./FlashcardsWidget";
import { CalculatorWidget } from "./CalculatorWidget";
import { TimerWidget } from "./TimerWidget";
import { Metric } from "./Metric";
import { Interactive } from "./Interactive";
import { Tabs } from "./Tabs";
import { CalloutWidget } from "./CalloutWidget";
import { TableWidget } from "./TableWidget";
import { ProgressWidget } from "./ProgressWidget";
import { AccordionWidget } from "./AccordionWidget";
import { GridWidget } from "./GridWidget";
import { ReflectionWidget } from "./ReflectionWidget";
import { LinksWidget } from "./LinksWidget";
export function RenderBlock({
  block,
  scope,
}: {
  block: GardenBlock;
  scope?: string;
}) {
  const editor = useGardenInline();
  switch (block.type) {
    case "github":
      return <GitHubWidget block={block} />;
    case "music-track-card":
      return <MusicTrackCard block={block} />;
    case "music-stats-grid":
      return <MusicStatsGrid block={block} />;
    case "listening-heatmap":
      return <ListeningHeatmap block={block} />;
    case "listening-history":
      return <ListeningHistory block={block} />;
    case "music-dna":
      return <MusicDNA block={block} />;
    case "mood-scatter":
      return <MoodScatter block={block} />;
    case "mood-timeline":
      return <MoodTimeline block={block} />;
    case "music-relations":
      return <MusicRelations block={block} />;
    case "music-location-map":
      return <MusicLocationMap block={block} />;
    case "music-session-timeline":
      return <MusicSessionTimeline block={block} />;
    case "music-top-albums":
      return <MusicTopAlbums block={block} />;
    case "music-enrichment-progress":
      return <MusicEnrichmentProgress block={block} />;
    case "quiz":
      return <QuizWidget key={JSON.stringify(block)} block={block} />;
    case "study-card":
      return <StudyCardWidget block={block} />;
    case "bible-reference":
      return <BibleReferenceWidget block={block} />;
    case "overview":
      return <OverviewWidget block={block} />;
    case "project-board":
      return <ProjectBoardWidget block={block} />;
    case "links":
      return <LinksWidget block={block} />;
    case "diagram":
      return <DiagramWidget block={block} />;
    case "sparkline":
      return <SparklineWidget block={block} />;
    case "gauge":
      return <GaugeWidget block={block} />;
    case "slider":
      return <SliderWidget key={JSON.stringify(block)} block={block} />;
    case "terminal":
      return <TerminalWidget block={block} />;
    case "pipeline":
      return <PipelineWidget block={block} />;
    case "flashcards":
      return (
        <FlashcardsWidget
          key={editor ? block.id : JSON.stringify(block)}
          block={block}
        />
      );
    case "calculator":
      return <CalculatorWidget key={JSON.stringify(block)} block={block} />;
    case "timer":
      return <TimerWidget key={JSON.stringify(block)} block={block} />;
    case "dashboard":
      return <DashboardWidget block={block} />;
    case "flowchart":
      return <FlowchartWidget block={block} />;
    case "metric":
      return <Metric block={block} />;
    case "reflection":
      return <ReflectionWidget block={block} />;
    case "grid":
      return <GridWidget block={block} />;
    case "checklist":
    case "counter":
    case "form":
      return <Interactive block={block} scope={scope} />;
    case "chart":
      return <Chart block={block} />;
    case "tabs":
      return <Tabs block={block} />;
    case "calendar":
      return <Calendar block={block} />;
    case "timeline":
      return <TimelineWidget block={block} />;
    case "music":
      return <MusicWidget block={block} />;
    case "project-status":
      return <ProjectStatusWidget block={block} />;
    case "accordion":
      return <AccordionWidget block={block} />;
    case "progress":
      return <ProgressWidget block={block} />;
    case "table":
      return <TableWidget block={block} />;
    case "gallery":
      return <GalleryWidget block={block} />;
    case "callout":
      return <CalloutWidget block={block} />;
    case "code":
      return <CodeWidget block={block} />;
  }
}
