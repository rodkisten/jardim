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
export function Metric({
  block,
}: {
  block: { title: string; value?: number; before?: number; after?: number; unit?: string };
}) {
  const display = (value: number) => format(value) + (block.unit ?? '');
  return (
    <Frame title={block.title}>
      {block.value !== undefined ? (
        <div className="garden-ui-kpi">{display(block.value)}</div>
      ) : block.before !== undefined && block.after !== undefined ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['Antes', block.before],
              ['Depois', block.after],
            ].map(([label, value]) => (
              <div key={label} className="garden-ui-inset flex flex-col gap-2">
                <div className="garden-ui-caption">{label}</div>
                <div className="garden-ui-kpi break-words">{display(Number(value))}</div>
                {block.unit === '%' && (
                  <Progress
                    value={Math.max(0, Math.min(100, Number(value)))}
                    aria-label={String(label)}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 garden-ui-caption">
            {block.after < block.before ? (
              <ArrowDownRight className="size-4" aria-hidden="true" />
            ) : (
              <ArrowUpRight className="size-4" aria-hidden="true" />
            )}
            <span>
              Variação:{' '}
              <strong className="text-foreground">
                {block.after > block.before ? '+' : ''}
                {format(block.after - block.before)} {block.unit === '%' ? 'p.p.' : block.unit}
              </strong>
            </span>
          </div>
        </>
      ) : null}
    </Frame>
  );
}

