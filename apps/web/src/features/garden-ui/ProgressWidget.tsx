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
export function ProgressWidget({block}:{block:Extract<GardenBlock,{type:'progress'}>}){
      const percentage = (block.value / block.max) * 100;
      return (
        <Frame title={block.title}>
          <div className="flex items-baseline justify-between gap-2">
            <div className="garden-ui-kpi">
              {format(block.value)} <span className="garden-ui-caption">/ {format(block.max)}</span>
            </div>
            <Badge variant="secondary">{format(percentage)}%</Badge>
          </div>
          <Progress aria-label={block.title} value={percentage} />
        </Frame>
      );
    }

}
