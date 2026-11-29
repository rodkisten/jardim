import { CulturalCard } from './CulturalCard';
import { culturalLink } from '../utils/cultural-link';
import './rich-content.css';
import { TechnicalContent } from './TechnicalContent';
import { Attachment } from './Attachment';
import { Snippet } from './Snippet';
import { culturalLink } from '../utils/cultural-link';
import { useModules } from '../hooks/useModules';
import { LinkPreviews } from './LinkPreviews';
import { extractLinks } from '../utils/link-preview';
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
function RichNode({ node, depth = 0, hideSpotify = false }: { node: Node; depth?: number; hideSpotify?: boolean }): ReactNode {
  const children =
    depth >= 12
      ? null
      : nodes(node.content).map((child, i) => <RichNode key={i} node={child} depth={depth + 1} hideSpotify={hideSpotify} />);
  switch (node.type) {
    case 'text': {
      let value: ReactNode = typeof node.text === 'string' ? node.text.slice(0, 20000) : '';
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
      const width = size === 'small' ? 'max-w-48' : size === 'medium' ? 'max-w-sm' : 'max-w-full';
      return typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id)
        ? <figure className={alignment + ' ' + width}><Attachment id={id} />{typeof attrs(node).caption === 'string' && attrs(node).caption ? <figcaption className="mt-2 text-center font-sans text-sm text-muted-foreground">{String(attrs(node).caption)}</figcaption> : null}</figure>
        : null;
    }
    case 'jardimCulturalEmbed': {
      const href = attrs(node).href;
      return typeof href === 'string' && culturalLink(href) ? <CulturalCard value={href} /> : null;
    }
    case 'paragraph': {
      const links = nodes(node.content).flatMap((part) => {
        if (part.type !== 'text' || nodes(part.marks).some((mark) => mark.type === 'code'))
          return [];
        const mark = nodes(part.marks).find((item) => item.type === 'link');
        const href = mark ? safeLink(attrs(mark).href) : undefined;
        return href ? [href] : typeof part.text === 'string' ? extractLinks(part.text) : [];
      });
      return (
        <>
          <p>{children}</p>
          <LinkPreviews text={links.join('\n')} />
        </>
      );
    }
    case 'heading': {
      const level = Number(attrs(node).level);
      const Heading = ([1, 2, 3, 4, 5, 6].includes(level) ? `h${level}` : 'h3') as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      return <Heading>{children}</Heading>;
    }
    case 'paragraph': {
      const text = nodes(node.content).map((child) => typeof child.text === 'string' ? child.text : '').join('');
      if (hideSpotify && culturalLink(text.trim())?.provider === 'Spotify') return null;
      return <p>{children}</p>;
    }
    case 'heading':
      return <h3 className="text-lg font-semibold">{children}</h3>;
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
          <label><input type="checkbox" checked={attrs(node).checked === true} disabled aria-label="Tarefa" /></label>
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
export function RichMemory({ memory }: { memory: Memory }) {
  const preferences = useModules();
  const hideSpotify = preferences.richCards && preferences.providers.Spotify;
  return (
    <div className="jardim-rich-content prose max-w-none min-w-0 break-words">
      {memory.richDocument ? (
        nodes(memory.richDocument.content).map((node, i) => <RichNode key={i} node={node} hideSpotify={hideSpotify} />)
      ) : (
        <p>{memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, '').split('\n').filter((line) => !hideSpotify || culturalLink(line.trim())?.provider !== 'Spotify').join('\n').trim()}</p>
      )}
      {!memory.richDocument && <LinkPreviews text={memory.body} />}
    </div>
  );
}
