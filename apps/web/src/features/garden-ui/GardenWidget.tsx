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
import './garden-ui.css';
import { TechnicalContent } from '../../components/TechnicalContent';
import { ProjectBoard, GardenLinks } from './ProjectBoard';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Progress } from '../../components/ui/progress';
import { parseGardenBlock, type GardenBlock } from './schema';
import { useGardenState } from './state';
import { renderMarkdown } from '../../utils/markdown-engine';

const format = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
const colors = [
  'var(--primary)',
  'var(--chart-2, #498b7a)',
  'var(--chart-3, #a575ce)',
  'var(--chart-4, #ce8055)',
  'var(--chart-5, #6699c8)',
];

function MarkdownText({ source }: { source: string }) {
  const html = useMemo(
    () => renderMarkdown(source.replaceAll('<', '&lt;').replaceAll('>', '&gt;')),
    [source],
  );
  return <div className="garden-ui-copy break-words" dangerouslySetInnerHTML={{ __html: html }} />;
}

type Tone = 'info' | 'success' | 'warning' | 'error' | 'pending';
const toneLabel = {
  info: 'Informação',
  success: 'Concluído',
  warning: 'Atenção',
  error: 'Falha',
  pending: 'Pendente',
};
const toneIcon = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
  pending: CircleHelp,
};

function Frame({
  title,
  icon,
  tone,
  children,
}: {
  title?: string;
  icon?: ReactNode;
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <Card className="not-prose garden-ui-card" data-tone={tone}>
      {title && (
        <div className="garden-ui-header">
          {icon}
          {title}
        </div>
      )}
      <div className="garden-ui-content">{children}</div>
    </Card>
  );
}
function SyncStatus({ error, status }: { error: string; status: string }) {
  if (!error && !status) return null;
  const Icon = error
    ? AlertCircle
    : status === 'Sincronizado'
      ? Cloud
      : status === 'Neste dispositivo'
        ? CloudOff
        : Info;
  return (
    <div
      className="garden-ui-status"
      data-tone={error ? 'error' : undefined}
      role={error ? 'alert' : 'status'}
    >
      <Icon aria-hidden="true" />
      <span className={error ? 'garden-ui-error' : undefined}>{error || status}</span>
    </div>
  );
}
function Metric({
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

const axisNumber = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
function Chart({ block }: { block: Extract<GardenBlock, { type: 'chart' }> }) {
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

function Interactive({
  block,
  scope,
}: {
  block: Extract<GardenBlock, { type: 'checklist' | 'counter' | 'form' }>;
  scope?: string;
}) {
  const state = useGardenState(scope, block.id);
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<Record<string, string | number>>({});
  if (!state.ready) return <Frame title={block.title}>{state.error || 'Carregando estado…'}</Frame>;
  if (block.type === 'checklist') {
    const checked = (item: (typeof block.items)[number]) =>
      typeof state.values[item.id] === 'boolean' ? state.values[item.id] === true : item.checked;
    const count = block.items.filter(checked).length;
    return (
      <Frame title={block.title}>
        <div className="flex items-center justify-between">
          <strong className="garden-ui-kpi">
            {block.items.length ? Math.round((count / block.items.length) * 100) : 0}%
          </strong>
          <span className="garden-ui-caption">
            {count}/{block.items.length}
          </span>
        </div>
        <Progress
          aria-label="Tarefas concluídas"
          value={block.items.length ? (100 * count) / block.items.length : 0}
        />
        <div className="garden-ui-list">
          {block.items.map((item) => (
            <label key={item.id} className="garden-ui-check-row">
              <Checkbox.Root
                className="garden-ui-checkbox"
                checked={checked(item)}
                aria-label={item.label}
                onCheckedChange={(value) => void state.update({ [item.id]: value === true })}
              >
                <Checkbox.Indicator>
                  <Check size={14} strokeWidth={2.5} />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span className={checked(item) ? 'line-through text-muted-foreground' : ''}>
                {item.label}
              </span>
            </label>
          ))}
        </div>
        <SyncStatus error={state.error} status={state.syncState} />
      </Frame>
    );
  }
  if (block.type === 'counter') {
    const readCount = (stored: unknown) =>
      typeof stored === 'number' ? Math.max(block.min, Math.min(block.max, stored)) : block.initial;
    const value = readCount(state.values.count);
    return (
      <Frame title={block.title}>
        <div className="garden-ui-inset flex items-center justify-between gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="garden-ui-touch min-w-11"
            aria-label="Diminuir"
            disabled={value <= block.min}
            onClick={() =>
              state.update((current) => ({
                count: Math.max(block.min, readCount(current.count) - 1),
              }))
            }
          >
            <Minus size={18} />
          </Button>
          <strong className="garden-ui-kpi" aria-live="polite">
            {value}
          </strong>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="garden-ui-touch min-w-11"
            aria-label="Aumentar"
            disabled={value >= block.max}
            onClick={() =>
              state.update((current) => ({
                count: Math.min(block.max, readCount(current.count) + 1),
              }))
            }
          >
            <Plus size={18} />
          </Button>
        </div>
        <SyncStatus error={state.error} status={state.syncState} />
      </Frame>
    );
  }
  const get = (field: (typeof block.fields)[number]) => {
    const value = draft[field.id] ?? state.values[field.id];
    if (field.type === 'slider')
      return typeof value === 'number'
        ? Math.max(field.min, Math.min(field.max, value))
        : field.default;
    if (field.type === 'select')
      return typeof value === 'string' && field.options.includes(value)
        ? value
        : (field.options[0] ?? '');
    return typeof value === 'string' ? value : '';
  };
  return (
    <Frame title={block.title}>
      <div className="grid gap-4">
        {block.fields.map((field) => (
          <label key={field.id} className="garden-ui-field">
            <span className="garden-ui-field-label">
              {field.label}{' '}
              {field.type === 'slider' && (
                <span className="garden-ui-field-value">{get(field)}</span>
              )}
            </span>
            {field.type === 'slider' ? (
              <Slider.Root
                className="garden-ui-slider"
                min={field.min}
                max={field.max}
                value={[Number(get(field))]}
                onValueChange={([value]) => {
                  if (value !== undefined) {
                    setDraft((d) => ({ ...d, [field.id]: value }));
                    setNotice('');
                  }
                }}
              >
                <Slider.Track className="garden-ui-slider-track">
                  <Slider.Range className="garden-ui-slider-range" />
                </Slider.Track>
                <Slider.Thumb className="garden-ui-slider-thumb" aria-label={field.label} />
              </Slider.Root>
            ) : field.type === 'textarea' ? (
              <Textarea
                maxLength={12000}
                value={get(field)}
                onChange={(e) => {
                  setDraft({ ...draft, [field.id]: e.target.value });
                  setNotice('');
                }}
              />
            ) : (
              <select
                aria-label={field.label}
                value={get(field)}
                onChange={(e) => {
                  setDraft({ ...draft, [field.id]: e.target.value });
                  setNotice('');
                }}
              >
                {field.options.map((option, i) => (
                  <option key={i}>{option}</option>
                ))}
              </select>
            )}
          </label>
        ))}
        <Button
          type="button"
          className="garden-ui-touch w-full"
          onClick={() => {
            void state
              .update(Object.fromEntries(block.fields.map((f) => [f.id, get(f)])))
              .then((saved) => {
                if (saved) {
                  setDraft({});
                  setNotice(
                    scope ? 'Guardado neste dispositivo.' : 'Alterações aplicadas na prévia.',
                  );
                }
              });
          }}
        >
          Guardar
        </Button>
        <SyncStatus error={state.error} status={state.syncState || notice} />
      </div>
    </Frame>
  );
}

function Tabs({ block }: { block: Extract<GardenBlock, { type: 'tabs' }> }) {
  return (
    <Frame>
      <ShadcnTabs defaultValue="0" className="garden-ui-tabs">
        <div className="garden-ui-scroll p-0.5">
          <TabsList aria-label="Seções">
            {block.items.map((item, i) => (
              <TabsTrigger value={String(i)} key={i}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {block.items.map((item, i) => (
          <TabsContent key={i} value={String(i)}>
            <MarkdownText source={item.content} />
          </TabsContent>
        ))}
      </ShadcnTabs>
    </Frame>
  );
}
function Calendar({ block }: { block: Extract<GardenBlock, { type: 'calendar' }> }) {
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
function RenderBlock({ block, scope }: { block: GardenBlock; scope?: string }) {
  switch (block.type) {
    case 'project-board':
      return (
        <Frame title={block.title}>
          <ProjectBoard items={block.items} />
        </Frame>
      );
    case 'links':
      return (
        <Frame title={block.title}>
          <GardenLinks links={block.items} />
        </Frame>
      );
    case 'diagram':
      return (
        <Frame title={block.title}>
          <TechnicalContent language={block.language} source={block.content} />
        </Frame>
      );
    case 'metric':
      return <Metric block={block} />;
    case 'reflection':
      return (
        <Frame title={block.title} icon={<Quote />}>
          <MarkdownText source={block.content} />
        </Frame>
      );
    case 'grid':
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
    case 'music':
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
    case 'project-status':
      return (
        <Frame>
          <div className="garden-ui-list">
            {block.items.map((item, i) => {
              const Icon = toneIcon[item.status];
              return (
                <div
                  key={i}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold">{item.name}</div>
                    <div className="garden-ui-caption mt-1">{item.description}</div>
                  </div>
                  <Badge variant="outline" className="garden-ui-badge" data-tone={item.status}>
                    <Icon aria-hidden="true" />
                    {toneLabel[item.status]}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Frame>
      );
    case 'accordion':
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
    case 'progress': {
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
    case 'table':
      return (
        <Frame>
          <div className="garden-ui-scroll rounded-lg border border-border">
            <table className="garden-ui-table">
              <thead>
                <tr>
                  {block.columns.map((column, i) => (
                    <th scope="col" key={i}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Frame>
      );
    case 'gallery':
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
    case 'callout': {
      const Icon = toneIcon[block.variant];
      return (
        <Frame title={block.title} icon={<Icon />} tone={block.variant}>
          {block.title !== toneLabel[block.variant] && (
            <span className="garden-ui-caption garden-ui-tone">{toneLabel[block.variant]}</span>
          )}
          <MarkdownText source={block.content} />
        </Frame>
      );
    }
    case 'code':
      return (
        <Frame title={block.language} icon={<Code2 />}>
          <pre className="garden-ui-code">
            <code>{block.content}</code>
          </pre>
        </Frame>
      );
  }
}
export function GardenWidget({ source, scope }: { source: string; scope?: string }) {
  const result = useMemo(() => parseGardenBlock(source), [source]);
  if (!result.ok)
    return (
      <Frame title="Bloco Garden UI inválido" icon={<AlertCircle />} tone="error">
        <div role="status" className="break-words text-muted-foreground">
          {result.message}
        </div>
        <details>
          <summary className="garden-ui-accordion-trigger">
            Ver código original <ChevronDown size={16} />
          </summary>
          <pre className="garden-ui-code">{source}</pre>
        </details>
      </Frame>
    );
  return (
    <RenderBlock
      key={JSON.stringify([scope, result.block.id, result.block.type])}
      block={result.block}
      scope={scope}
    />
  );
}
