import { HashtagText } from './Hashtag';
import { useMemo } from 'react';
import { renderMarkdown } from '../utils/markdown-engine';
import { mediaWidth } from '../utils/markdown-media';
import { culturalLink } from '../utils/cultural-link';
import { SpotifyTimelineRow } from './SpotifyTimelineRow';
import { SocialPreview } from './CulturalEmbedNode';
import './rich-content.css';
import { TechnicalContent } from './TechnicalContent';
import { Attachment } from './Attachment';
import { Snippet } from './Snippet';
import { LinkPreviews } from './LinkPreviews';
import { safeWebUrl } from '../utils/link-preview';
import type { ReactNode } from 'react';
import type { Memory } from '@rodkisten/jardim-contracts';
type Node = { type?: unknown; text?: unknown; attrs?: unknown; marks?: unknown; content?: unknown };
const nodes = (value: unknown): Node[] =>
  Array.isArray(value)
    ? value
        .filter((item): item is Node => !!item && typeof item === 'object' && !Array.isArray(item))
        .slice(0, 500)
    : [];
const attrs = (node: Node): Record<string, unknown> =>
  node.attrs && typeof node.attrs === 'object' && !Array.isArray(node.attrs)
    ? (node.attrs as Record<string, unknown>)
    : {};
function safeLink(value: unknown) {
  if (typeof value !== 'string') return;
  try {
    const url = new URL(value);
    if (['https:', 'http:', 'mailto:'].includes(url.protocol)) return url.href;
  } catch {
    /* Optional operation failed; retain the existing local state. */
  }
}
function RichNode({
  node,
  depth = 0,
  preview = false,
  compactSpotify = false,
}: {
  node: Node;
  depth?: number;
  preview?: boolean;
  compactSpotify?: boolean;
}): ReactNode {
  const children =
    depth >= 12
      ? null
      : nodes(node.content)
          .slice(0, preview ? 12 : 500)
          .map((child, i) => (
            <RichNode
              key={i}
              node={child}
              depth={depth + 1}
              preview={preview}
              compactSpotify={compactSpotify}
            />
          ));
  switch (node.type) {
    case 'text': {
      let value: ReactNode =
        typeof node.text === 'string' ? node.text.slice(0, preview ? 500 : 20000) : '';
      if (!preview && typeof value === 'string' && !nodes(node.marks).some(mark => mark.type === 'code' || mark.type === 'link')) value = <HashtagText text={value}/>;
      for (const mark of nodes(node.marks)) {
        switch (mark.type) {
          case 'bold':
            value = <strong>{value}</strong>;
            break;
          case 'italic':
            value = <em>{value}</em>;
            break;
          case 'underline':
            value = <u>{value}</u>;
            break;
          case 'strike':
            value = <s>{value}</s>;
            break;
          case 'code':
            value = <code>{value}</code>;
            break;
          case 'highlight':
            value = <mark>{value}</mark>;
            break;
          case 'link': {
            const href = safeLink(attrs(mark).href);
            if (href)
              value = (
                <a
                  className="text-primary underline"
                  href={href}
                  rel="nofollow noopener noreferrer"
                  target="_blank"
                >
                  {value}
                </a>
              );
            break;
          }
        }
      }
      return value;
    }
    case 'jardimMedia': {
      const id = attrs(node).id;
      const align = attrs(node).align;
      const size = attrs(node).size;
      const alignment = align === 'left' ? 'mr-auto' : align === 'right' ? 'ml-auto' : 'mx-auto';
      const percent = mediaWidth(attrs(node).widthPercent);
      const width =
        percent !== undefined
          ? 'max-w-full'
          : size === 'small'
            ? 'max-w-48'
            : size === 'medium'
              ? 'max-w-sm'
              : 'max-w-full';
      return typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id) ? (
        <figure
          className={alignment + ' ' + width}
          style={percent === undefined ? undefined : { width: percent + '%' }}
        >
          <Attachment id={id} />
          {typeof attrs(node).caption === 'string' && attrs(node).caption ? (
            <figcaption className="mt-2 text-center font-sans text-sm text-muted-foreground">
              {String(attrs(node).caption)}
            </figcaption>
          ) : null}
        </figure>
      ) : null;
    }
    case 'jardimCulturalEmbed': {
      const href = attrs(node).href;
      if (
        compactSpotify &&
        typeof href === 'string' &&
        culturalLink(href)?.provider === 'Spotify' &&
        culturalLink(href)?.kind === 'track'
      )
        return <SpotifyTimelineRow href={culturalLink(href)!.href} />;
      return typeof href === 'string' ? (
        <SocialPreview href={href} mode={attrs(node).mode} />
      ) : null;
    }
    case 'paragraph': {
      const parts = nodes(node.content);
      const text = parts
        .map((part) => (typeof part.text === 'string' ? part.text : ''))
        .join('')
        .trim();
      const url = /^https?:\/\/\S+$/i.test(text) && safeWebUrl(text);
      if (
        url &&
        parts.every(
          (part) => part.type === 'text' && !nodes(part.marks).some((mark) => mark.type === 'code'),
        )
      )
        return compactSpotify &&
          culturalLink(url.href)?.provider === 'Spotify' &&
          culturalLink(url.href)?.kind === 'track' ? (
          <SpotifyTimelineRow href={culturalLink(url.href)!.href} />
        ) : culturalLink(url.href)?.provider === 'Spotify' ? (
          <SocialPreview href={url.href} mode="embed" />
        ) : (
          <LinkPreviews text={url.href} fallback={<p>{children}</p>} />
        );
      return <p>{children}</p>;
    }
    case 'heading': {
      const level = Number(attrs(node).level);
      const Heading = ([1, 2, 3, 4, 5, 6].includes(level) ? `h${level}` : 'h3') as
        'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      return <Heading>{children}</Heading>;
    }
    case 'blockquote':
      return <blockquote className="border-l-2 border-primary pl-3">{children}</blockquote>;
    case 'bulletList':
      return <ul className="list-disc pl-5">{children}</ul>;
    case 'orderedList':
      return <ol className="list-decimal pl-5">{children}</ol>;
    case 'taskList':
      return <ul data-type="taskList">{children}</ul>;
    case 'taskItem':
      return (
        <li data-type="taskItem">
          <label>
            <input
              type="checkbox"
              checked={attrs(node).checked === true}
              disabled
              aria-label="Tarefa"
            />
          </label>
          <div>{children}</div>
        </li>
      );
    case 'listItem':
      return <li>{children}</li>;
    case 'table':
      return (
        <div className="jardim-table-scroll overflow-x-auto">
          <table className="w-full border-collapse">
            <tbody>{children}</tbody>
          </table>
        </div>
      );
    case 'tableRow':
      return <tr>{children}</tr>;
    case 'tableHeader':
      return <th className="border border-border bg-muted p-2 text-left">{children}</th>;
    case 'tableCell':
      return <td className="border border-border p-2">{children}</td>;
    case 'codeBlock':
      if (preview)
        return (
          <p className="text-xs text-muted-foreground">
            Bloco de código · abra a memória para visualizar
          </p>
        );
      if (['mermaid', 'math', 'latex'].includes(String(attrs(node).language)))
        return (
          <TechnicalContent
            language={String(attrs(node).language)}
            source={nodes(node.content)
              .map((n) => (typeof n.text === 'string' ? n.text : ''))
              .join('')}
          />
        );
      return (
        <Snippet
          code={nodes(node.content)
            .map((n) => (typeof n.text === 'string' ? n.text : ''))
            .join('')}
          language={
            typeof attrs(node).language === 'string' ? String(attrs(node).language) : 'plaintext'
          }
        />
      );
    case 'hardBreak':
      return <br />;
    case 'horizontalRule':
      return <hr className="border-border" />;
    default:
      return <>{children}</>;
  }
}
export function RichMemory({
  memory,
  preview = false,
  compactSpotify: _compactSpotify = false,
}: {
  memory: Memory;
  preview?: boolean;
  compactSpotify?: boolean;
}) {
  const oracleMarkdown = !memory.richDocument && memory.tags.includes('oráculo') && memory.tags.includes('ia');
  const safeHtml = useMemo(() => oracleMarkdown ? renderMarkdown(memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, '').trim()) : '', [oracleMarkdown, memory.body]);
  return (
    <div className="jardim-rich-content prose max-w-none min-w-0 break-words">
      {oracleMarkdown ? <div className="oracle-prose" dangerouslySetInnerHTML={{ __html: safeHtml }} /> : memory.richDocument ? (
        (preview
          ? nodes(memory.richDocument.content)
              .filter((node) => node.type !== 'paragraph' || nodes(node.content).length > 0)
              .slice(0, 3)
          : nodes(memory.richDocument.content)
        ).map((node, i) => <RichNode key={i} node={node} preview={preview} />)
      ) : (
        <p><HashtagText text={memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, '').trim()}/></p>
      )}
      {!memory.richDocument && <LinkPreviews text={memory.body} />}
    </div>
  );
}
