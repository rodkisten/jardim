import { GardenCodeViews } from '../../garden-ui/GardenCodeViews';
import { TableKit } from '@tiptap/extension-table';
import { Markdown } from '@tiptap/markdown';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import TextAlign from '@tiptap/extension-text-align';
import Typography from '@tiptap/extension-typography';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { CulturalEmbedNode } from '../../editor/components/CulturalEmbedNode';
import { MediaNode } from '../../media/components/MediaNode';
import type { Draft } from '../../../utils/draft';
import { normalizeSocialBlocks } from './normalize-social-blocks';

export function createDiaryExtensions() {
  return [
      TableKit.configure({ table: { resizable: false } }),
      MediaNode,
      CulturalEmbedNode,
      Markdown,
      GardenCodeViews,
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Typography,
      StarterKit.configure({ link: { autolink: true, linkOnPaste: true, openOnClick: false } }),
      Placeholder.configure({ placeholder: 'O que você quer lembrar de hoje?' }),
    ];
}

export function createDiaryContent(draft: Draft): import('@tiptap/core').JSONContent {
  return draft.document
      ? {
          type: 'doc',
          content: normalizeSocialBlocks(
            draft.document.content as import('@tiptap/core').JSONContent[] | undefined,
          ),
        }
      : {
          type: 'doc',
          content: normalizeSocialBlocks(
            draft.body.split('\n').map((line) => ({
              type: 'paragraph',
              content: line ? [{ type: 'text', text: line }] : [],
            })),
          ),
        };
}
