import {
  Type,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code,
  Table2,
  Network,
  Sigma,
  Link,
  Minus,
  ImagePlus,
  Paperclip,
  type LucideIcon,
} from "lucide-react";
import { preloadGardenWidget } from "../../garden-ui/lazy-widgets";
import { gardenComponentIcon } from "../../garden-ui/component-icons";
import type { Editor } from "@tiptap/core";
import type { ComposerAttachment } from "../../../utils/composer-store";
import {
  gardenTemplates,
  gardenPlannedTemplates,
  createGardenBlock,
  normalizeBlockQuery,
} from "../../garden-ui/catalog";
import { embedUrl } from "../../../utils/cultural-link";
import { safeWebUrl } from "../../../utils/link-preview";

export function createBlockMenuEntries(
  editor: Editor,
  attachments: ComposerAttachment[],
  query: string,
  onPhoto?: () => void,
) {
  const entries: {
    label: string;
    run: () => unknown;
    disabled?: boolean;
    icon: LucideIcon;
    preload?: () => void;
  }[] = [
    ...gardenPlannedTemplates.map((template) => ({
      label:
        "Garden · " +
        template.category +
        " · " +
        template.label +
        " · Overview",
      disabled: template.disabled,
      icon: gardenComponentIcon(template.type),
      run: () => undefined,
    })),
    ...gardenTemplates.map((template) => ({
      label: "Garden · " + template.category + " · " + template.label,
      icon: gardenComponentIcon(template.block.type),
      preload: () => preloadGardenWidget(createGardenBlock(template).type),
      run: () =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: "codeBlock",
            attrs: { language: "garden" },
            content: [
              {
                type: "text",
                text: JSON.stringify(createGardenBlock(template), null, 2),
              },
            ],
          })
          .run(),
    })),
    {
      label: "Texto",
      icon: Type,
      run: () => editor.chain().focus().setParagraph().run(),
    },
    {
      label: "Título 1",
      icon: Heading1,
      run: () => editor.chain().focus().setHeading({ level: 1 }).run(),
    },
    {
      label: "Título 2",
      icon: Heading2,
      run: () => editor.chain().focus().setHeading({ level: 2 }).run(),
    },
    {
      label: "Título 3",
      icon: Heading3,
      run: () => editor.chain().focus().setHeading({ level: 3 }).run(),
    },
    {
      label: "Lista",
      icon: List,
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Lista numerada",
      icon: ListOrdered,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "Checklist",
      icon: ListChecks,
      run: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      label: "Citação",
      icon: Quote,
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "Código snippet",
      icon: Code,
      run: () => editor.chain().focus().setCodeBlock().run(),
    },
    {
      label: "Tabela",
      icon: Table2,
      run: () =>
        editor
          .chain()
          .focus()
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run(),
    },
    {
      label: "Mermaid diagrama",
      icon: Network,
      run: () =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: "codeBlock",
            attrs: { language: "mermaid" },
            content: [{ type: "text", text: "flowchart TD\n  A --> B" }],
          })
          .run(),
    },
    {
      label: "Fórmula matemática KaTeX",
      icon: Sigma,
      run: () =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: "codeBlock",
            attrs: { language: "math" },
            content: [{ type: "text", text: "E = mc^2" }],
          })
          .run(),
    },
    {
      label: "Link, card ou embed",
      icon: Link,
      run: () => {
        const value = prompt("Cole o endereço do link");
        const link = value && safeWebUrl(value);
        if (!link) return false;
        return editor
          .chain()
          .focus()
          .insertContent({
            type: "jardimCulturalEmbed",
            attrs: {
              href: link.href,
              mode: embedUrl(link.href) ? "embed" : "card",
            },
          })
          .run();
      },
    },
    {
      label: "Separador",
      icon: Minus,
      run: () => editor.chain().focus().setHorizontalRule().run(),
    },
    ...(onPhoto
      ? [{ label: "Foto do dispositivo", icon: ImagePlus, run: onPhoto }]
      : []),
    ...attachments
      .filter((a) => a.id)
      .map((a) => ({
        label: "Anexo: " + a.name,
        icon: Paperclip,
        run: () =>
          editor
            .chain()
            .focus()
            .insertContent({ type: "jardimMedia", attrs: { id: a.id } })
            .run(),
      })),
  ].filter((x) =>
    normalizeBlockQuery(x.label).includes(normalizeBlockQuery(query)),
  );

  return entries;
}
