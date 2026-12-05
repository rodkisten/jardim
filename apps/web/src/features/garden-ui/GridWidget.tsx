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
export function GridWidget({block}:{block:Extract<GardenBlock,{type:'grid'}>}){
return (
        <div className="garden-ui-grid not-prose">
          <div className="garden-ui-grid-inner" data-columns={block.columns}>
            {block.children.map((child, i) =>
              child.type === 'metric' ? (
                <Metric key={i} block={child} />
              ) : (
                <Frame key={i} title={child.title}>
                  <MarkdownText source={child.content} />
                </Frame>
              ),
            )}
          </div>
        </div>
      );

}
