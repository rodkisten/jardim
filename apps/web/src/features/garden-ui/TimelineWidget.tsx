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
import { Metric } from './Metric';
export function TimelineWidget({block}:{block:Extract<GardenBlock,{type:'timeline'}>}){
return (
        <Frame>
          <div className="garden-ui-timeline">
            {block.items.map((item, i) => (
              <div key={i} className="contents">
                <div
                  className="garden-ui-timeline-marker"
                  data-last={i === block.items.length - 1}
                  aria-hidden="true"
                />
                <div className="min-w-0 pb-3 last:pb-0">
                  <div className="garden-ui-caption">
                    <time dateTime={item.date}>
                      {new Intl.DateTimeFormat('pt-BR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'UTC',
                      }).format(new Date(item.date + 'T12:00:00Z'))}
                    </time>
                  </div>
                  <div className="font-medium">{item.title}</div>
                </div>
              </div>
            ))}
          </div>
        </Frame>
      );

}
