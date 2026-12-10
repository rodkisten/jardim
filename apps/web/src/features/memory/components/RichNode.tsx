import { useContext, type ReactNode } from 'react';
import { GardenScope } from '../../garden-ui/GardenMarkdown';
import { GardenWidget } from '../../garden-ui/GardenWidget';
import { HashtagText } from '../../../components/Hashtag';
import { mediaWidth } from '../../../utils/markdown-media';
import { culturalLink } from '../../../utils/cultural-link';
import { SpotifyTimelineRow } from '../../../components/SpotifyTimelineRow';
import { SocialPreview } from '../../editor/components/CulturalEmbedNode';
import { TechnicalContent } from '../../../components/TechnicalContent';
import { Attachment } from '../../../components/Attachment';
import { Snippet } from '../../../components/Snippet';
import { LinkPreviews } from '../../../components/LinkPreviews';
import { safeWebUrl } from '../../../utils/link-preview';
import { nodes, attrs, safeLink, type Node } from '../lib/rich-node-utils';
export function RichNode({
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
  const gardenScope = useContext(GardenScope);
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
      if (
        !preview &&
        typeof value === 'string' &&
        !nodes(node.marks).some((mark) => mark.type === 'code' || mark.type === 'link')
      )
        value = <HashtagText text={value} />;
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
        | 'h1'
        | 'h2'
        | 'h3'
        | 'h4'
        | 'h5'
        | 'h6';
      return <Heading>{children}</Heading>;
    }
    case 'blockquote':
      return <blockquote>{children}</blockquote>;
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
        <div
          className="jardim-table-scroll overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Tabela com rolagem horizontal"
        >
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
      if (attrs(node).language === 'garden')
        return (
          <GardenWidget
            source={nodes(node.content)
              .map((n) => (typeof n.text === 'string' ? n.text : ''))
              .join('')}
            scope={gardenScope}
          />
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
