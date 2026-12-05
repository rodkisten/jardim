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
export function AccordionWidget({block}:{block:Extract<GardenBlock,{type:'accordion'}>}){
return (
        <Frame>
          <Accordion.Root type="multiple" className="garden-ui-list">
            {block.items.map((item, i) => (
              <Accordion.Item key={i} value={String(i)}>
                <Accordion.Header asChild>
                  <div>
                    <Accordion.Trigger className="garden-ui-accordion-trigger">
                      {item.title}
                      <ChevronDown size={16} aria-hidden="true" />
                    </Accordion.Trigger>
                  </div>
                </Accordion.Header>
                <Accordion.Content className="pb-3">
                  <MarkdownText source={item.content} />
                </Accordion.Content>
              </Accordion.Item>
            ))}
          </Accordion.Root>
        </Frame>
      );

}
