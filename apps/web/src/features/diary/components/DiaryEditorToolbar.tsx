import type { Editor } from "@tiptap/core";
import type { ContextType, Dispatch, SetStateAction } from "react";
import type { MediaContext } from "../../media/components/MediaNode";
import type { useWritingPreferences } from "../hooks/useWritingPreferences";
import type { useDiaryMarkdownState } from "../hooks/useDiaryMarkdown";
import { createDiaryFormattingTools } from "../lib/diary-formatting-tools";
import { Type, ChevronDown, Maximize2, Minimize2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Button } from "@rodkisten/girassol/react";
import { BlockMenu } from "../../editor/components/BlockMenu";
import { BlockOutline } from "../../editor/components/BlockOutline";
import { TableTools } from "../../editor/components/TableTools";

type Props = {
  editor: Editor;
  attachments: ContextType<typeof MediaContext>;
  containedImmersive?: boolean;
  preferences: ReturnType<typeof useWritingPreferences>;
  markdownState: ReturnType<typeof useDiaryMarkdownState>;
  setInsert: Dispatch<
    SetStateAction<{ text: string; nonce: number } | undefined>
  >;
  language: string;
  onFiles?: (files: File[]) => void;
  choosePhoto: () => void;
};

export function DiaryEditorToolbar({
  editor,
  attachments,
  preferences,
  containedImmersive = false,
  markdownState,
  setInsert,
  language,
  onFiles,
  choosePhoto,
}: Props) {
  const {
    immersive,
    setImmersive,
    writingFont,
    setWritingFont,
    writingSize,
    setWritingSize,
    immersiveButton,
  } = preferences;
  const {
    markdown,
    setMarkdown,
    markdownError,
    conversionPending,
    validatedSource,
  } = markdownState;
  const tools = createDiaryFormattingTools(editor, language);
  return (
    <div
      className={
        immersive || containedImmersive
          ? "sticky top-0 z-10 border-b border-border/50 bg-background p-2"
          : "border-b border-border/50 p-1"
      }
    >
      <div className="jardim-editor-toolbar flex min-w-0 flex-nowrap items-center gap-1 overflow-x-auto overscroll-x-contain sm:gap-1 [&_button]:shrink-0 [&_button]:max-sm:px-2">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Modo do editor"
            >
              {markdown === null ? "Visual" : "Markdown"}{" "}
              <ChevronDown className="size-3" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              collisionPadding={12}
              className="z-[100] min-w-36 rounded-xl border border-border bg-card p-1 shadow-xl"
            >
              {(["Visual", "Markdown"] as const).map((mode) => (
                <DropdownMenu.Item
                  key={mode}
                  disabled={
                    mode === "Visual" &&
                    markdown !== null &&
                    (!!markdownError ||
                      conversionPending ||
                      validatedSource.current !== markdown)
                  }
                  className="rounded px-3 py-2 text-sm outline-none focus:bg-muted data-[disabled]:opacity-40"
                  onSelect={() => {
                    if (mode === "Visual") {
                      if (
                        markdown !== null &&
                        validatedSource.current !== markdown
                      )
                        return;
                      editor.setEditable(true);
                      setMarkdown(null);
                      return;
                    }
                    if (markdown === null) {
                      validatedSource.current = null;
                      setInsert(undefined);
                      setMarkdown(editor.getMarkdown());
                    }
                    editor.setEditable(false);
                  }}
                >
                  {mode}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        {markdown === null && (
          <>
            <BlockMenu
              editor={editor}
              attachments={attachments}
              onPhoto={onFiles ? choosePhoto : undefined}
            />
            <span className="hidden sm:contents">
              <BlockOutline editor={editor} />
              <TableTools editor={editor} />
            </span>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Formatar texto"
                >
                  <Type className="size-4" />{" "}
                  <span className="hidden sm:inline">Formatar</span>{" "}
                  <ChevronDown className="size-3" />
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="start"
                  sideOffset={5}
                  className="z-[100] max-h-[min(60dvh,var(--radix-dropdown-menu-content-available-height))] min-w-44 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-xl"
                >
                  {tools.map(({ label, Icon, run }) => (
                    <DropdownMenu.Item
                      key={label}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
                      onSelect={run}
                    >
                      <Icon className="size-4" /> {label}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </>
        )}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Tipografia"
            >
              <Type className="size-4" /> Aa
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              collisionPadding={12}
              className="z-[100] min-w-48 rounded-xl border border-border bg-card p-2 shadow-xl"
            >
              <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                Fonte de escrita
              </DropdownMenu.Label>
              <DropdownMenu.RadioGroup
                value={writingFont}
                onValueChange={setWritingFont}
              >
                {Object.entries({
                  editorial: "Editorial · serif",
                  sans: "Sans-serif",
                  mono: "Monoespaçada",
                }).map(([value, label]) => (
                  <DropdownMenu.RadioItem
                    key={value}
                    value={value}
                    className="rounded px-3 py-2 text-sm outline-none focus:bg-muted data-[state=checked]:text-primary"
                  >
                    {label}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                Tamanho
              </DropdownMenu.Label>
              <DropdownMenu.RadioGroup
                value={String(writingSize)}
                onValueChange={(value) => setWritingSize(Number(value))}
              >
                {[16, 18, 20, 22, 24].map((size) => (
                  <DropdownMenu.RadioItem
                    key={size}
                    value={String(size)}
                    className="rounded px-3 py-2 text-sm outline-none focus:bg-muted data-[state=checked]:text-primary"
                  >
                    {size} px
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        {!containedImmersive && <button
          ref={immersiveButton}
          type="button"
          className="ml-auto shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-muted"
          aria-label={immersive ? "Sair do modo de escrita" : "Expandir editor"}
          aria-pressed={immersive}
          onClick={() => setImmersive((value) => !value)}
        >
          {immersive ? (
            <Minimize2 className="size-4" />
          ) : (
            <Maximize2 className="size-4" />
          )}
        </button>}
      </div>
    </div>
  );
}
