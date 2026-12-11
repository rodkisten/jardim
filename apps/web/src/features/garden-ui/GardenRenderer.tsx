import { QuizWidget } from './QuizWidget';
import { StudyCardWidget } from './StudyCardWidget';
import { BibleReferenceWidget } from './BibleReferenceWidget';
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
    case 'quiz':
      return <QuizWidget key={JSON.stringify(block)} block={block} />;
    case 'study-card':
      return <StudyCardWidget block={block} />;
    case 'bible-reference':
      return <BibleReferenceWidget block={block} />;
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
