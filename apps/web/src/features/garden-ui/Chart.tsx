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
const axisNumber = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
export function Chart({ block }: { block: Extract<GardenBlock, { type: 'chart' }> }) {
  const [index, setSelected] = useState(0);
  const selected = Math.min(index, block.data.length - 1);
  const active = block.data[selected];
  const isPie = block.variant === 'pie';
  // Normalize before arithmetic to keep coordinates finite even for very large inputs.
  const magnitude = Math.max(1, ...block.data.map((d) => Math.abs(d.value)));
  const normalized = block.data.map((d) => d.value / magnitude);
  const high = Math.max(0, ...normalized);
  const low = Math.min(0, ...normalized);
  const scale = high - low || 1;
  const y = (n: number) => 144 - ((n - low) / scale) * 116;
  const x = (i: number) => 40 + ((i + 0.5) * 272) / block.data.length;
  const total = normalized.reduce((sum, value) => sum + value, 0);
  const fraction = isPie ? normalized[selected] / total : 0;
  const tickValues = high === low ? [0] : [high, (high + low) / 2, low];
  let offset = 0;
  return (
    <Frame title={block.title}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <div className="garden-ui-caption">{active.label}</div>
          <div className="garden-ui-kpi break-words" aria-live="polite">
            {format(active.value)}
          </div>
        </div>
        {isPie && <Badge variant="secondary">{format(fraction * 100)}%</Badge>}
      </div>
      {isPie ? (
        <svg viewBox="0 0 220 180" className="garden-ui-chart" role="img" aria-label={block.title}>
          <circle cx="110" cy="90" r="64" fill="none" stroke="var(--muted)" strokeWidth="22" />
          {block.data.map((d, i) => {
            const length = (normalized[i] / total) * 100;
            const start = offset;
            offset += length;
            return (
              length > 0 && (
                <circle
                  key={i}
                  cx="110"
                  cy="90"
                  r="64"
                  fill="none"
                  stroke={colors[i % colors.length]}
                  strokeWidth={selected === i ? 26 : 21}
                  pathLength="100"
                  strokeDasharray={
                    Math.max(0, length - Math.min(0.65, length * 0.15)) +
                    ' ' +
                    (100 - Math.max(0, length - Math.min(0.65, length * 0.15)))
                  }
                  strokeDashoffset={-start}
                  transform="rotate(-90 110 90)"
                  opacity={selected === i ? 1 : 0.66}
                >
                  <title>
                    {d.label}: {format(d.value)}
                  </title>
                </circle>
              )
            );
          })}
          <text
            x="110"
            y="90"
            textAnchor="middle"
            dominantBaseline="middle"
            className="garden-ui-chart-center"
          >
            {axisNumber.format(fraction * 100)}%
          </text>
        </svg>
      ) : (
        <svg viewBox="0 0 320 164" className="garden-ui-chart" role="img" aria-label={block.title}>
          {tickValues.map((tick, i) => (
            <g key={i}>
              <line x1="38" x2="312" y1={y(tick)} y2={y(tick)} className="garden-ui-chart-line" />
              <text x="32" y={y(tick) + 3} textAnchor="end">
                {axisNumber.format(tick * magnitude)}
              </text>
            </g>
          ))}
          {block.variant === 'line' && (
            <polyline
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={normalized.map((n, i) => x(i) + ',' + y(n)).join(' ')}
            />
          )}
          {normalized.map((n, i) =>
            block.variant === 'line' ? (
              <circle
                key={i}
                cx={x(i)}
                cy={y(n)}
                r={selected === i ? 4.5 : 2.6}
                stroke={selected === i ? 'var(--card)' : 'none'}
                strokeWidth="1.5"
                fill="var(--primary)"
              >
                <title>
                  {block.data[i].label}: {format(block.data[i].value)}
                </title>
              </circle>
            ) : (
              <rect
                key={i}
                x={x(i) - Math.min(20, (272 / block.data.length) * 0.32)}
                y={Math.min(y(0), y(n))}
                width={Math.min(40, (272 / block.data.length) * 0.64)}
                height={Math.max(1, Math.abs(y(n) - y(0)))}
                rx="3"
                fill="var(--primary)"
                opacity={selected === i ? 1 : 0.42}
              >
                <title>
                  {block.data[i].label}: {format(block.data[i].value)}
                </title>
              </rect>
            ),
          )}
          {block.data.length <= 7 &&
            block.data.map((d, i) => (
              <text key={i} x={x(i)} y="158" textAnchor="middle">
                {d.label.length > 6 ? d.label.slice(0, 5) + '…' : d.label}
              </text>
            ))}
        </svg>
      )}
      <div className="garden-ui-chart-legend" role="group" aria-label="Selecionar dado">
        {block.data.map((d, i) => (
          <button
            key={i}
            type="button"
            className="garden-ui-chart-choice"
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            <span
              className="garden-ui-chart-swatch"
              style={{ background: isPie ? colors[i % colors.length] : 'var(--primary)' }}
              aria-hidden="true"
            />
            {d.label}
          </button>
        ))}
      </div>
    </Frame>
  );
}

