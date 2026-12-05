import { useMemo, useState, type ReactNode } from 'react';
import { Accordion, Checkbox, Slider } from 'radix-ui';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Cloud,
  CloudOff,
  Code2,
  ExternalLink,
  ImageIcon,
  Info,
  Minus,
  Music2,
  Plus,
  Quote,
} from 'lucide-react';
import { Badge } from '../../components/ui/badge';
import { Tabs as ShadcnTabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { Textarea } from '../../components/ui/textarea';
import { TechnicalContent } from '../../components/TechnicalContent';
import { ProjectBoard, GardenLinks } from './ProjectBoard';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Progress } from '../../components/ui/progress';
import { parseGardenBlock, type GardenBlock } from './schema';
import { useGardenState } from './state';
import { renderMarkdown } from '../../utils/markdown-engine';

import { format, colors, MarkdownText, toneLabel, toneIcon, Frame, SyncStatus } from './widget-shared';
export function Calendar({ block }: { block: Extract<GardenBlock, { type: 'calendar' }> }) {
  const [selectedDate, setSelected] = useState(
    block.events.find((e) => e.date.startsWith(block.month))?.date ?? block.month + '-01',
  );
  const selected = selectedDate.startsWith(block.month) ? selectedDate : block.month + '-01';
  const start = new Date(block.month + '-01T12:00:00Z');
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return (
    <Frame
      title={new Intl.DateTimeFormat('pt-BR', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(start)}
      icon={<CalendarDays />}
    >
      <div className="garden-ui-calendar">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, i) => (
          <span key={i} className="garden-ui-caption">
            {day}
          </span>
        ))}
        {Array.from({ length: start.getUTCDay() }, (_, i) => (
          <span key={'blank' + i} />
        ))}
        {Array.from({ length: end.getUTCDate() }, (_, i) => {
          const date = block.month + '-' + String(i + 1).padStart(2, '0');
          return (
            <button
              type="button"
              key={date}
              aria-label={
                date + (block.events.some((e) => e.date === date) ? ' · com registros' : '')
              }
              aria-pressed={date === selected}
              onClick={() => setSelected(date)}
              className="garden-ui-day"
            >
              {i + 1}
              {block.events.some((e) => e.date === date) && (
                <span className="garden-ui-event-dot" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="garden-ui-inset">
        <div className="garden-ui-caption mb-1">
          {new Intl.DateTimeFormat('pt-BR', {
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
          }).format(new Date(selected + 'T12:00:00Z'))}
        </div>
        {block.events
          .filter((e) => e.date === selected)
          .map((e, i) => (
            <div key={i}>{e.title}</div>
          ))}
        {!block.events.some((e) => e.date === selected) && (
          <span className="text-muted-foreground">Sem registros.</span>
        )}
      </div>
    </Frame>
  );
}
