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
export function GalleryWidget({block}:{block:Extract<GardenBlock,{type:'gallery'}>}){
return (
        <Frame>
          {block.items.map((item, i) => (
            <figure key={i} className="garden-ui-inset flex items-center gap-3 m-0">
              <div className="size-12 shrink-0 rounded-lg grid place-items-center bg-muted text-muted-foreground">
                <ImageIcon size={20} aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{item.alt}</div>
                {item.caption && (
                  <figcaption className="garden-ui-caption">{item.caption}</figcaption>
                )}
              </div>
              {item.url && (
                <Button asChild variant="outline" size="icon" className="garden-ui-touch min-w-11">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={'Abrir imagem: ' + item.alt}
                  >
                    <ExternalLink size={16} />
                  </a>
                </Button>
              )}
            </figure>
          ))}
        </Frame>
      );

}
