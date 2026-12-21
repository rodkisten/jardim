import { parseGitHubReference } from "../../garden-ui/github-reference";
import { Node, mergeAttributes } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { CulturalCard } from "../../../components/CulturalCard";
import { Dialog, DropdownMenu } from "radix-ui";
import { useState } from "react";
import {
  GripVertical,
  MoreHorizontal,
  ExternalLink,
  Trash2,
  Link2,
  LayoutPanelTop,
  Play,
} from "lucide-react";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import { safeWebUrl } from "../../../utils/link-preview";
import { LinkCard } from "../../../components/LinkPreviews";
import { isTweetLink } from "../../../components/GardenTweet";
import { embedUrl, culturalLink } from "../../../utils/cultural-link";

import {
  socialMarkerPrefix,
  parseSocialMarker,
  serializeSocialMarker,
} from "../../../utils/social-marker";
export { culturalMarker } from "../../../utils/social-marker";

export function SocialPreview({
  href,
  mode,
}: {
  href: string;
  mode?: unknown;
}) {
  const url = safeWebUrl(href);
  if (!url) return null;
  if (mode === "link")
    return (
      <a
        href={url.href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-primary underline"
      >
        {url.href}
      </a>
    );
  if (mode !== "card" && culturalLink(url.href))
    return <CulturalCard value={url.href} />;
  return <LinkCard value={url.href} />;
}

function EmbedView({ node, deleteNode, updateAttributes }: NodeViewProps) {
  const url = String(node.attrs.href ?? "");
  const mode = String(node.attrs.mode ?? "embed");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(url);
  const [choosing, setChoosing] = useState(Boolean(node.attrs.chooseMode));
  const valid = safeWebUrl(draft);
  const choose = (value: string) => {
    updateAttributes({ mode: value, chooseMode: false });
    setChoosing(false);
  };
  return (
    <NodeViewWrapper
      className="jardim-embed my-2 min-w-0 max-w-full rounded-xl border border-border/50 p-1"
      contentEditable={false}
    >
      <div className="mb-1 flex items-center gap-1 font-sans text-xs text-muted-foreground">
        <span
          data-drag-handle
          className="cursor-grab touch-none p-2"
          aria-label="Arrastar bloco"
        >
          <GripVertical className="size-4" />
        </span>
        <span className="min-w-0 flex-1 truncate">
          {safeWebUrl(url)?.hostname}
        </span>
        <DropdownMenu.Root
          open={choosing}
          onOpenChange={(open) => {
            setChoosing(open);
            if (!open && node.attrs.chooseMode)
              updateAttributes({ chooseMode: false });
          }}
        >
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label="Opções do link"
              className="rounded-md p-2 hover:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              collisionPadding={12}
              className="z-[100] min-w-44 rounded-xl border border-border bg-card p-1 font-sans shadow-xl"
            >
              <DropdownMenu.RadioGroup value={mode} onValueChange={choose}>
                {(
                  [
                    { value: "link", label: "Link", Icon: Link2 },
                    { value: "card", label: "Card", Icon: LayoutPanelTop },
                    { value: "embed", label: "Embed", Icon: Play },
                  ] as const
                ).map(({ value, label, Icon }) => (
                  <DropdownMenu.RadioItem
                    key={value}
                    value={value}
                    disabled={value === "embed" && !embedUrl(url)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted data-[state=checked]:text-primary data-[disabled]:opacity-40"
                  >
                    <Icon className="size-4" />
                    {label}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
              <DropdownMenu.Item
                className="rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
                onSelect={() => {
                  setDraft(url);
                  setEditing(true);
                }}
              >
                Editar endereço
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Item
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
                onSelect={() => {
                  const href = safeWebUrl(url)?.href;
                  if (href) window.open(href, "_blank", "noopener,noreferrer");
                }}
              >
                <ExternalLink className="size-4" />
                Abrir original
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-destructive outline-none focus:bg-muted"
                onSelect={deleteNode}
              >
                <Trash2 className="size-4" />
                Remover bloco
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <SocialPreview href={url} mode={mode} />
      <Dialog.Root open={editing} onOpenChange={setEditing}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[110] bg-black/50" />
          <Dialog.Content className="fixed inset-x-3 top-1/3 z-[111] mx-auto max-w-md rounded-xl border border-border bg-card p-4 font-sans shadow-xl">
            <Dialog.Title className="text-sm font-medium">
              Editar endereço
            </Dialog.Title>
            <Dialog.Description className="mb-2 text-xs text-muted-foreground">
              Altere o link sem mover o bloco.
            </Dialog.Description>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!valid) return;
                updateAttributes({
                  href: valid.href,
                  mode:
                    mode === "embed" && !embedUrl(valid.href) ? "card" : mode,
                });
                setEditing(false);
              }}
            >
              <input
                type="url"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-label="Endereço"
                className="w-full rounded-md border border-border bg-background p-2 text-base"
              />
              <div className="mt-3 flex justify-end gap-2">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="rounded-md px-3 py-2 text-sm"
                  >
                    Cancelar
                  </button>
                </Dialog.Close>
                <button
                  type="submit"
                  disabled={!valid}
                  className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
                >
                  Salvar
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </NodeViewWrapper>
  );
}

export const CulturalEmbedNode = Node.create({
  name: "jardimCulturalEmbed",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      href: { default: "" },
      mode: { default: "embed" },
      chooseMode: { default: false, rendered: false },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-jardim-embed]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-jardim-embed": "" }),
    ];
  },
  markdownTokenizer: {
    name: "jardimCulturalEmbed",
    level: "block",
    start(source) {
      return source.indexOf(socialMarkerPrefix);
    },
    tokenize(source) {
      const raw = source.split("\n")[0];
      const parsed = parseSocialMarker(raw);
      return parsed
        ? { type: "jardimCulturalEmbed", raw, ...parsed }
        : undefined;
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.createNode("jardimCulturalEmbed", {
      href: token.href,
      mode: token.mode,
    });
  },
  renderMarkdown(node) {
    return (
      serializeSocialMarker(String(node.attrs?.href ?? ""), node.attrs?.mode) +
      "\n\n"
    );
  },
  renderText({ node }) {
    return String(node.attrs.href ?? "");
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleKeyDown: (view, event) => {
            if (
              event.key !== "Enter" ||
              event.shiftKey ||
              event.isComposing ||
              !view.state.selection.empty
            )
              return false;
            const { $from } = view.state.selection;
            if (
              $from.depth !== 1 ||
              $from.parent.type.name !== "paragraph" ||
              $from.parentOffset !== $from.parent.content.size
            )
              return false;
            const text = $from.parent.textContent.trim();
            const github = parseGitHubReference(text);
            if (github && (github.kind === "commit" || github.kind === "pull" || github.kind === "repository")) {
              const block = view.state.schema.nodes.codeBlock;
              const paragraph = view.state.schema.nodes.paragraph;
              if (block && paragraph) {
                const source = JSON.stringify({ version: 1, id: crypto.randomUUID(), type: "github", kind: github.kind, url: github.url });
                const replacement = block.create({ language: "garden" }, view.state.schema.text(source));
                const from = $from.before();
                const tr = view.state.tr.replaceWith(from, $from.after(), [replacement, paragraph.create()]);
                tr.setSelection(TextSelection.create(tr.doc, from + replacement.nodeSize + 1));
                view.dispatch(tr.scrollIntoView());
                return true;
              }
            }
            if (!/^https?:\/\/\S+$/i.test(text)) return false;
            const url = safeWebUrl(text);
            const paragraph = view.state.schema.nodes.paragraph;
            const block = view.state.schema.nodes[this.name];
            if (!url || !paragraph || !block) return false;
            const from = $from.before();
            const replacement = block.create({
              href: url.href,
              mode: embedUrl(url.href) ? "embed" : "card",
            });
            const tr = view.state.tr.replaceWith(from, $from.after(), [
              replacement,
              paragraph.create(),
            ]);
            tr.setSelection(
              TextSelection.create(tr.doc, from + replacement.nodeSize + 1),
            );
            view.dispatch(tr.scrollIntoView());
            return true;
          },
          handlePaste: (view, event) => {
            const text =
              event.clipboardData?.getData("text/plain").trim() ?? "";
            const github = parseGitHubReference(text);
            if (github && !view.state.selection.$from.parent.type.spec.code && !event.clipboardData?.files.length && (github.kind === "commit" || github.kind === "pull" || github.kind === "repository")) {
              return this.editor.commands.insertContent({
                type: "codeBlock",
                attrs: { language: "garden" },
                content: [{ type: "text", text: JSON.stringify({ version: 1, id: crypto.randomUUID(), type: "github", kind: github.kind, url: github.url }) }],
              });
            }
            if (
              !/^https?:\/\/\S+$/i.test(text) ||
              view.state.selection.$from.parent.type.spec.code ||
              event.clipboardData?.files.length
            )
              return false;
            const url = safeWebUrl(text);
            if (!url) return false;
            return this.editor.commands.insertContent({
              type: this.name,
              attrs: {
                href: url.href,
                mode: embedUrl(url.href) ? "embed" : "card",
                chooseMode: !isTweetLink(url.href) && culturalLink(url.href)?.provider !== "Spotify",
              },
            });
          },
        },
      }),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(EmbedView);
  },
});
