import { VoicePlayer } from "../../../components/VoicePlayer";
import { ImageOcrPanel } from "../../../components/ImageOcrPanel";
import { moveBlockTo } from "../../../utils/block-operations";
import { DropdownMenu } from "radix-ui";
import {
  MoreHorizontal,
  Trash2,
  GripVertical,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from "lucide-react";
import { mediaWidth, resizeMediaWidth } from "../../../utils/markdown-media";
import { useContext, useEffect, useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { MediaContext, MediaReplaceContext } from "../lib/media-context";
export function MediaView({
  node,
  deleteNode,
  updateAttributes,
  editor,
  getPos,
  selected,
}: NodeViewProps) {
  const attachments = useContext(MediaContext),
    attachment = attachments.find((a) => a.id === node.attrs.id);
  const replaceMedia = useContext(MediaReplaceContext);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [original, setOriginal] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setOriginal(false);
    setBroken(false);
  }, [attachment?.blob]);
  const previewBlob =
    original && attachment?.original ? attachment.original : attachment?.blob;
  useEffect(() => {
    if (!previewBlob) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(previewBlob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [previewBlob]);
  const move = (direction: number) => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    editor.state.doc.forEach((_node, offset, index) => {
      if (offset === pos) moveBlockTo(editor, index, index + direction);
    });
  };
  const captionInput = useRef<HTMLInputElement>(null);
  const [editingCaption, setEditingCaption] = useState(false);
  const resizeRoot = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState<number | null>(null);
  const resizeStart = useRef<{ x: number; width: number } | null>(null);
  const alignment =
    node.attrs.align === "left"
      ? "mr-auto"
      : node.attrs.align === "right"
        ? "ml-auto"
        : "mx-auto";
  const percent = mediaWidth(node.attrs.widthPercent);
  const width =
    resizing !== null || percent !== undefined
      ? "max-w-full"
      : node.attrs.size === "small"
        ? "max-w-48"
        : node.attrs.size === "medium"
          ? "max-w-sm"
          : "max-w-full";
  return (
    <NodeViewWrapper
      className="not-prose my-3 w-full min-w-0 max-w-full"
      contentEditable={false}
    >
      <input
        ref={replaceInput}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file && attachment?.id) void replaceMedia?.(attachment.id, file);
        }}
      />
      <div
        ref={resizeRoot}
        className={
          alignment +
          " " +
          width +
          " relative rounded-lg " +
          (selected ? "ring-1 ring-primary/50" : "")
        }
        style={{
          width:
            resizing !== null
              ? resizing + "%"
              : percent !== undefined
                ? percent + "%"
                : undefined,
          maxWidth: "100%",
        }}
      >
        <div className="mb-1 flex items-center justify-between gap-2 font-sans text-xs text-muted-foreground">
          <button
            type="button"
            draggable
            data-drag-handle
            aria-label="Arrastar mídia"
            className="shrink-0 cursor-grab rounded p-2 active:cursor-grabbing"
          >
            <GripVertical className="size-4" />
          </button>
          {attachment?.optimizing && (
            <span role="status" className="shrink-0 text-xs text-primary">
              Otimizando…
            </span>
          )}
          <span className="min-w-0 flex-1 truncate">
            {attachment?.name ?? "Anexo indisponível"}
          </span>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                className="shrink-0 rounded p-2 hover:bg-muted"
                aria-label="Opções da mídia"
              >
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                collisionPadding={12}
                className="z-50 min-w-44 rounded-xl border border-border bg-card p-1 font-sans text-sm text-foreground shadow-xl"
              >
                <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                  Alinhamento
                </DropdownMenu.Label>
                <DropdownMenu.RadioGroup
                  value={node.attrs.align}
                  onValueChange={(align) => updateAttributes({ align })}
                >
                  {(["left", "center", "right"] as const).map((align) => (
                    <DropdownMenu.RadioItem
                      key={align}
                      value={align}
                      className="rounded px-3 py-2 outline-none focus:bg-muted data-[state=checked]:text-primary"
                    >
                      {align === "left"
                        ? "Esquerda"
                        : align === "right"
                          ? "Direita"
                          : "Centro"}
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                  Tamanho
                </DropdownMenu.Label>
                <DropdownMenu.RadioGroup
                  value={node.attrs.size}
                  onValueChange={(size) =>
                    updateAttributes({ size, widthPercent: null })
                  }
                >
                  {(["small", "medium", "full"] as const).map((size) => (
                    <DropdownMenu.RadioItem
                      key={size}
                      value={size}
                      className="rounded px-3 py-2 outline-none focus:bg-muted data-[state=checked]:text-primary"
                    >
                      {size === "small"
                        ? "Pequeno"
                        : size === "medium"
                          ? "Médio"
                          : "Grande"}
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Item
                  onSelect={() => move(-1)}
                  className="rounded px-3 py-2 outline-none focus:bg-muted"
                >
                  Mover para cima
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => move(1)}
                  className="rounded px-3 py-2 outline-none focus:bg-muted"
                >
                  Mover para baixo
                </DropdownMenu.Item>
                {replaceMedia && attachment?.blob.type.startsWith("image/") && (
                  <DropdownMenu.Item
                    onSelect={() => replaceInput.current?.click()}
                    className="rounded px-3 py-2 outline-none focus:bg-muted"
                  >
                    Substituir imagem
                  </DropdownMenu.Item>
                )}
                <DropdownMenu.Item
                  disabled={!attachment}
                  onSelect={() => {
                    if (!attachment) return;
                    const url = URL.createObjectURL(
                      attachment.original ?? attachment.blob,
                    );
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = attachment.originalName ?? attachment.name;
                    link.click();
                    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
                  }}
                  className="rounded px-3 py-2 outline-none focus:bg-muted"
                >
                  Baixar original
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => {
                    const pos = getPos();
                    if (typeof pos === "number")
                      editor
                        .chain()
                        .focus()
                        .insertContentAt(pos + node.nodeSize, node.toJSON())
                        .run();
                  }}
                  className="rounded px-3 py-2 outline-none focus:bg-muted"
                >
                  Duplicar bloco
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={deleteNode}
                  className="flex items-center gap-2 rounded px-3 py-2 text-destructive outline-none focus:bg-muted"
                >
                  <Trash2 className="size-4" /> Remover bloco
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
        {selected && (
          <div
            role="group"
            aria-label="Ferramentas da imagem"
            className="sticky top-2 z-10 mx-auto mb-2 flex w-fit max-w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-border bg-card p-1 shadow-md font-sans text-xs"
          >
            {(
              [
                { align: "left", Icon: AlignLeft, label: "Esquerda" },
                { align: "center", Icon: AlignCenter, label: "Centro" },
                { align: "right", Icon: AlignRight, label: "Direita" },
              ] as const
            ).map(({ align, Icon, label }) => (
              <button
                key={align}
                type="button"
                aria-label={label}
                aria-pressed={node.attrs.align === align}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => updateAttributes({ align })}
                className="rounded-md p-2 hover:bg-muted aria-pressed:bg-primary/10 aria-pressed:text-primary"
              >
                <Icon className="size-4" />
              </button>
            ))}
            <button
              type="button"
              className="rounded-md px-2 py-2 hover:bg-muted"
              onClick={() => {
                setEditingCaption(true);
                requestAnimationFrame(() => captionInput.current?.focus());
              }}
            >
              Legenda
            </button>
            <button
              type="button"
              className="rounded-md px-2 py-2 hover:bg-muted"
              onClick={() =>
                updateAttributes({ size: "full", widthPercent: null })
              }
            >
              100%
            </button>
          </div>
        )}
        {url &&
          attachment &&
          (attachment.blob.type.startsWith("image/") ? (
            broken ? (
              <p role="status" className="p-3 text-xs text-muted-foreground">
                Prévia indisponível. O arquivo foi preservado.
              </p>
            ) : (
              <img
                src={url}
                alt={attachment.name}
                onError={() => {
                  if (!original && attachment.original) setOriginal(true);
                  else setBroken(true);
                }}
                className="w-full rounded-lg object-contain"
              />
            )
          ) : attachment.blob.type.startsWith("video/") ? (
            <video src={url} controls playsInline className="w-full" />
          ) : attachment.blob.type.startsWith("audio/") ? (
            <VoicePlayer
              id={attachment.id ?? attachment.name + attachment.lastModified}
              url={url}
              blob={previewBlob}
            />
          ) : null)}
        {selected && attachment?.blob.type.startsWith("image/") && (
          <button
            type="button"
            aria-label="Redimensionar imagem"
            className="absolute right-0 top-1/2 z-10 h-10 w-6 touch-none cursor-ew-resize rounded-full border border-border bg-card shadow-sm"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const width = resizeRoot.current?.getBoundingClientRect().width;
              if (!width) return;
              resizeStart.current = { x: event.clientX, width };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const start = resizeStart.current;
              if (!start) return;
              setResizing(
                resizeMediaWidth(
                  start.width,
                  event.clientX - start.x,
                  resizeRoot.current?.parentElement?.clientWidth ?? start.width,
                ),
              );
            }}
            onPointerCancel={() => {
              resizeStart.current = null;
              setResizing(null);
            }}
            onLostPointerCapture={() => {
              resizeStart.current = null;
              setResizing(null);
            }}
            onPointerUp={(event) => {
              const start = resizeStart.current;
              if (!start) return;
              const available =
                resizeRoot.current?.parentElement?.clientWidth ?? start.width;
              updateAttributes({
                size: "full",
                widthPercent: resizeMediaWidth(
                  start.width,
                  event.clientX - start.x,
                  available,
                ),
              });
              resizeStart.current = null;
              setResizing(null);
            }}
          >
            <span className="mx-auto block h-5 w-1 rounded-full bg-primary" />
          </button>
        )}
        <div
          hidden={!selected}
          className="items-center justify-center gap-1 font-sans text-xs text-muted-foreground"
          style={{ display: selected ? "flex" : "none" }}
          role="group"
          aria-label="Largura da mídia"
        >
          {(["small", "medium", "full"] as const).map((size, index) => (
            <button
              key={size}
              type="button"
              aria-label={
                ["Largura pequena", "Largura média", "Largura total"][index]
              }
              aria-pressed={percent === undefined && node.attrs.size === size}
              onClick={() => updateAttributes({ size, widthPercent: null })}
              className="rounded px-3 py-2 aria-pressed:bg-muted aria-pressed:text-primary"
            >
              {["P", "M", "G"][index]}
            </button>
          ))}
        </div>
        {selected && (
          <div className="flex items-center gap-2 px-2 text-xs text-muted-foreground">
            <span>Largura</span>
            <input
              aria-label="Largura percentual"
              type="range"
              min={20}
              max={100}
              step={1}
              value={
                resizing ??
                percent ??
                (node.attrs.size === "small"
                  ? 35
                  : node.attrs.size === "medium"
                    ? 65
                    : 100)
              }
              onChange={(event) =>
                updateAttributes({
                  size: "full",
                  widthPercent: Number(event.target.value),
                })
              }
              className="min-w-0 flex-1 accent-primary"
            />
            <span className="tabular-nums">
              {resizing ??
                percent ??
                (node.attrs.size === "small"
                  ? 35
                  : node.attrs.size === "medium"
                    ? 65
                    : 100)}
              %
            </span>
          </div>
        )}
        {attachment?.id && attachment.blob.type.startsWith("image/") && (
          <div className="mt-2 font-sans">
            <ImageOcrPanel id={attachment.id} />
          </div>
        )}
        <input
          ref={captionInput}
          hidden={!selected && !editingCaption && !node.attrs.caption}
          onBlur={() => setEditingCaption(false)}
          aria-label="Legenda da mídia"
          placeholder="Adicionar legenda…"
          value={node.attrs.caption ?? ""}
          maxLength={500}
          onChange={(event) =>
            updateAttributes({ caption: event.target.value })
          }
          className="mt-1 w-full bg-transparent px-2 py-2 text-center font-sans text-base text-muted-foreground outline-none focus:bg-muted/30"
        />
      </div>
    </NodeViewWrapper>
  );
}
