import { useMemo } from 'react';
import type { Memory } from '@rodkisten/jardim-contracts';
import { hasGardenMarkdown, renderMarkdown } from '../../../utils/markdown-engine';
import { HashtagText } from '../../../components/Hashtag';
import { LinkPreviews } from '../../../components/LinkPreviews';
import { nodes } from '../lib/rich-node-utils';
import { RichNode } from './RichNode';
import '../../../components/rich-content.css';
import { GardenMarkdown, GardenScope } from '../../garden-ui/GardenMarkdown';
export function RichMemory({
  memory,
  preview = false,
  compactSpotify: _compactSpotify = false,
}: {
  memory: Memory;
  preview?: boolean;
  compactSpotify?: boolean;
}) {
  const oracleMarkdown =
    !memory.richDocument && memory.tags.includes('oráculo') && memory.tags.includes('ia');
  const gardenMarkdown = useMemo(
    () => !memory.richDocument && hasGardenMarkdown(memory.body),
    [memory.richDocument, memory.body],
  );
  const safeHtml = useMemo(
    () =>
      oracleMarkdown
        ? renderMarkdown(memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, '').trim())
        : '',
    [oracleMarkdown, memory.body],
  );
  return (
    <GardenScope.Provider value={preview ? undefined : memory.id}>
      <div className="jardim-rich-content prose max-w-none min-w-0 break-words">
        {gardenMarkdown ? (
          preview ? (
            <p className="text-xs text-muted-foreground">
              Garden UI · abra a memória para visualizar
            </p>
          ) : (
            <GardenMarkdown
              source={memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, '').trim()}
              scope={memory.id}
            />
          )
        ) : oracleMarkdown ? (
          <div className="oracle-prose" dangerouslySetInnerHTML={{ __html: safeHtml }} />
        ) : memory.richDocument ? (
          (preview
            ? nodes(memory.richDocument.content)
                .filter((node) => node.type !== 'paragraph' || nodes(node.content).length > 0)
                .slice(0, 3)
            : nodes(memory.richDocument.content)
          ).map((node, i) => <RichNode key={i} node={node} preview={preview} />)
        ) : (
          <p>
            <HashtagText text={memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, '').trim()} />
          </p>
        )}
        {!memory.richDocument && !gardenMarkdown && <LinkPreviews text={memory.body} />}
      </div>
    </GardenScope.Provider>
  );
}
