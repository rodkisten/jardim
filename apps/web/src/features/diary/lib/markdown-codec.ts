import { MarkdownManager } from '@tiptap/markdown';
import { TableKit } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';

export function createMarkdownCodec() {
  return new MarkdownManager({ extensions: [StarterKit, TableKit] });
}
