import { useMemo, useState, type ReactNode } from 'react';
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
  return <div className="break-words" dangerouslySetInnerHTML={{ __html: html }} />;
}

function Frame({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Card className="not-prose my-3 min-w-0 gap-3 p-4 font-sans text-sm shadow-none">
      {title && <div className="font-semibold">{title}</div>}
      {children}
    </Card>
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
        <div className="text-3xl font-semibold tabular-nums">{display(block.value)}</div>
      ) : block.before !== undefined && block.after !== undefined ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            {[
              ['Antes', block.before],
              ['Depois', block.after],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-lg bg-muted p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="break-all text-2xl font-semibold tabular-nums">
                  {display(Number(value))}
                </div>
                {block.unit === '%' && (
                  <Progress
                    value={Math.max(0, Math.min(100, Number(value)))}
                    aria-label={String(label)}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="text-xs text-muted-foreground">
            Variação: {format(block.after - block.before)}{' '}
            {block.unit === '%' ? 'p.p.' : block.unit}
          </div>
        </>
      ) : null}
    </Frame>
  );
}

function Chart({ block }: { block: Extract<GardenBlock, { type: 'chart' }> }) {
  const [selected, setSelected] = useState(0);
  const max = Math.max(0, ...block.data.map((d) => d.value));
  const min = Math.min(0, ...block.data.map((d) => d.value));
  const scale = Math.max(1, max - min);
  const y = (n: number) => 160 - ((n - min) / scale) * 140;
  const x = (i: number) => 20 + (i * 280) / Math.max(1, block.data.length - 1);
  const total = block.data.reduce((sum, d) => sum + d.value, 0);
  let offset = 0;
  return (
    <Frame title={block.title}>
      {block.variant === 'pie' ? (
        <svg
          viewBox="0 0 180 180"
          className="mx-auto w-44 max-w-full"
          role="img"
          aria-label={block.title}
        >
          {block.data.map((d, i) => {
            const length = (d.value / total) * 100;
            const start = offset;
            offset += length;
            return (
              <circle
                key={i}
                cx="90"
                cy="90"
                r="62"
                fill="none"
                stroke={colors[i % colors.length]}
                strokeWidth={selected === i ? 30 : 24}
                pathLength="100"
                strokeDasharray={length + ' ' + (100 - length)}
                strokeDashoffset={-start}
                transform="rotate(-90 90 90)"
              />
            );
          })}
        </svg>
      ) : (
        <svg viewBox="0 0 320 180" className="w-full" role="img" aria-label={block.title}>
          <line x1="10" y1={y(0)} x2="310" y2={y(0)} stroke="currentColor" opacity=".3" />
          {block.variant === 'line' && (
            <polyline
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.5"
              points={block.data.map((d, i) => x(i) + ',' + y(d.value)).join(' ')}
            />
          )}
          {block.data.map((d, i) =>
            block.variant === 'line' ? (
              <circle
                key={i}
                cx={x(i)}
                cy={y(d.value)}
                r={selected === i ? 5 : 3}
                fill="var(--primary)"
              />
            ) : (
              <rect
                key={i}
                x={10 + ((i + 0.15) * 300) / block.data.length}
                y={Math.min(y(0), y(d.value))}
                width={(0.7 * 300) / block.data.length}
                height={Math.max(1, Math.abs(y(0) - y(d.value)))}
                rx="2"
                fill="var(--primary)"
                opacity={selected === i ? 1 : 0.55}
              />
            ),
          )}
        </svg>
      )}
      <div className="flex flex-wrap gap-1">
        {block.data.map((d, i) => (
          <Button
            key={i}
            type="button"
            size="sm"
            variant={selected === i ? 'default' : 'outline'}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            {d.label}
          </Button>
        ))}
      </div>
      <div aria-live="polite" className="tabular-nums">
        {block.data[selected]?.label}: <strong>{format(block.data[selected]?.value ?? 0)}</strong>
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
          <strong className="text-2xl tabular-nums">
            {block.items.length ? Math.round((count / block.items.length) * 100) : 0}%
          </strong>
          <span className="text-xs text-muted-foreground">
            {count}/{block.items.length}
          </span>
        </div>
        <Progress
          aria-label="Tarefas concluídas"
          value={block.items.length ? (100 * count) / block.items.length : 0}
        />
        {block.items.map((item) => (
          <label key={item.id} className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={checked(item)}
              onChange={(e) => state.update({ [item.id]: e.target.checked })}
            />
            <span className={checked(item) ? 'line-through text-muted-foreground' : ''}>
              {item.label}
            </span>
          </label>
        ))}
        {state.error ? (
          <div role="alert">{state.error}</div>
        ) : (
          state.syncState && (
            <div role="status" className="text-xs text-muted-foreground">
              {state.syncState}
            </div>
          )
        )}
      </Frame>
    );
  }
  if (block.type === 'counter') {
    const readCount = (stored: unknown) =>
      typeof stored === 'number' ? Math.max(block.min, Math.min(block.max, stored)) : block.initial;
    const value = readCount(state.values.count);
    return (
      <Frame title={block.title}>
        <div className="flex items-center justify-center gap-4">
          <Button
            type="button"
            variant="outline"
            aria-label="Diminuir"
            disabled={value <= block.min}
            onClick={() =>
              state.update((current) => ({
                count: Math.max(block.min, readCount(current.count) - 1),
              }))
            }
          >
            −
          </Button>
          <strong className="text-3xl tabular-nums" aria-live="polite">
            {value}
          </strong>
          <Button
            type="button"
            variant="outline"
            aria-label="Aumentar"
            disabled={value >= block.max}
            onClick={() =>
              state.update((current) => ({
                count: Math.min(block.max, readCount(current.count) + 1),
              }))
            }
          >
            +
          </Button>
        </div>
        {state.error ? (
          <div role="alert">{state.error}</div>
        ) : (
          state.syncState && (
            <div role="status" className="text-xs text-muted-foreground">
              {state.syncState}
            </div>
          )
        )}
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
      <div className="grid gap-3">
        {block.fields.map((field) => (
          <label key={field.id} className="grid gap-1">
            <span className="font-medium">
              {field.label}{' '}
              {field.type === 'slider' && <span className="tabular-nums">{get(field)}</span>}
            </span>
            {field.type === 'slider' ? (
              <input
                className="w-full accent-primary"
                type="range"
                min={field.min}
                max={field.max}
                value={get(field)}
                onChange={(e) => {
                  setDraft({ ...draft, [field.id]: e.target.valueAsNumber });
                  setNotice('');
                }}
              />
            ) : field.type === 'textarea' ? (
              <textarea
                className="min-w-0 rounded-md border bg-background p-2"
                maxLength={12000}
                value={get(field)}
                onChange={(e) => {
                  setDraft({ ...draft, [field.id]: e.target.value });
                  setNotice('');
                }}
              />
            ) : (
              <select
                className="min-w-0 rounded-md border bg-background p-2"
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
        <div role="status" className="text-xs text-muted-foreground">
          {state.error || state.syncState || notice}
        </div>
      </div>
    </Frame>
  );
}

function Tabs({ block }: { block: Extract<GardenBlock, { type: 'tabs' }> }) {
  const [selected, setSelected] = useState(0);
  return (
    <Frame>
      <div className="flex flex-wrap gap-2">
        {block.items.map((item, i) => (
          <Button
            key={i}
            type="button"
            size="sm"
            variant={selected === i ? 'default' : 'outline'}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <MarkdownText source={block.items[selected]?.content ?? ''} />
    </Frame>
  );
}
function Calendar({ block }: { block: Extract<GardenBlock, { type: 'calendar' }> }) {
  const [selected, setSelected] = useState(
    block.events.find((e) => e.date.startsWith(block.month))?.date ?? block.month + '-01',
  );
  const start = new Date(block.month + '-01T12:00:00Z');
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return (
    <Frame title={block.month}>
      <div className="grid grid-cols-7 gap-1 text-center">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, i) => (
          <span key={i} className="text-xs text-muted-foreground">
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
              aria-label={date}
              aria-pressed={date === selected}
              onClick={() => setSelected(date)}
              className={
                'aspect-square min-w-0 rounded-md border text-xs ' +
                (date === selected
                  ? 'bg-primary text-primary-foreground'
                  : block.events.some((e) => e.date === date)
                    ? 'bg-muted font-bold'
                    : '')
              }
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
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
        <Frame title={block.title}>
          <MarkdownText source={block.content} />
        </Frame>
      );
    case 'grid':
      return (
        <div
          className={
            'grid min-w-0 gap-2 ' +
            ({
              1: 'grid-cols-1',
              2: 'sm:grid-cols-2',
              3: 'sm:grid-cols-2 lg:grid-cols-3',
              4: 'sm:grid-cols-2 lg:grid-cols-4',
            }[block.columns] ?? '')
          }
        >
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
          {block.items.map((item, i) => (
            <div key={i} className="border-l-2 border-primary pl-3">
              <div className="text-xs text-muted-foreground">{item.date}</div>
              <div className="font-medium">{item.title}</div>
            </div>
          ))}
        </Frame>
      );
    case 'music':
      return (
        <Frame title={block.title}>
          <div className="text-muted-foreground">{block.artist}</div>
          <a
            href={block.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline"
          >
            Abrir música
          </a>
        </Frame>
      );
    case 'project-status':
      return (
        <Frame>
          {block.items.map((item, i) => (
            <div key={i} className="border-b border-border pb-2 last:border-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{item.name}</strong>
                <span className="rounded-full bg-muted px-2 py-1 text-xs">
                  {
                    {
                      success: 'Concluído',
                      warning: 'Atenção',
                      pending: 'Pendente',
                      error: 'Falha',
                    }[item.status]
                  }
                </span>
              </div>
              <div className="text-xs text-muted-foreground">{item.description}</div>
            </div>
          ))}
        </Frame>
      );
    case 'accordion':
      return (
        <Frame>
          {block.items.map((item, i) => (
            <details key={i} className="rounded-md border p-2">
              <summary className="cursor-pointer font-medium">{item.title}</summary>
              <MarkdownText source={item.content} />
            </details>
          ))}
        </Frame>
      );
    case 'progress':
      return (
        <Frame title={block.title}>
          <div className="text-2xl font-semibold tabular-nums">
            {format(block.value)} / {format(block.max)}
          </div>
          <Progress aria-label={block.title} value={(100 * block.value) / block.max} />
        </Frame>
      );
    case 'table':
      return (
        <Frame>
          <div className="overflow-x-auto">
            <table>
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
            <figure key={i} className="rounded-md bg-muted p-3">
              <div>{item.alt}</div>
              {item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline"
                >
                  Abrir imagem
                </a>
              )}
              <figcaption className="text-xs text-muted-foreground">{item.caption}</figcaption>
            </figure>
          ))}
        </Frame>
      );
    case 'callout':
      return (
        <Frame title={block.title}>
          <span className="text-xs text-muted-foreground">
            {
              { warning: 'Atenção', info: 'Informação', success: 'Sucesso', error: 'Erro' }[
                block.variant
              ]
            }
          </span>
          <MarkdownText source={block.content} />
        </Frame>
      );
    case 'code':
      return (
        <Frame title={block.language}>
          <pre className="overflow-x-auto">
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
      <Frame title="Bloco Garden UI inválido">
        <div role="status" className="break-words text-muted-foreground">
          {result.message}
        </div>
        <details>
          <summary>Ver código original</summary>
          <pre className="overflow-x-auto">{source}</pre>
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
