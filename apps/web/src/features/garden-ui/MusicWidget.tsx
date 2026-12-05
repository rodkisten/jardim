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
export function MusicWidget({block}:{block:Extract<GardenBlock,{type:'music'}>}){
return (
        <Frame>
          <div className="flex items-center gap-3 min-w-0">
            <div className="garden-ui-inset grid place-items-center size-12 shrink-0">
              <Music2 size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold break-words">{block.title}</div>
              <div className="garden-ui-caption">{block.artist}</div>
            </div>
            <Button asChild size="icon" variant="outline" className="garden-ui-touch min-w-11">
              <a
                href={block.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={'Abrir música: ' + block.title}
              >
                <ExternalLink size={16} />
              </a>
            </Button>
          </div>
        </Frame>
      );

}
