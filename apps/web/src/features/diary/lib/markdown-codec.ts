import { MarkdownManager } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';

export function createMarkdownCodec() {
  return new MarkdownManager({ extensions: [StarterKit] });
}
