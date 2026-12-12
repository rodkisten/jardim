import { DropdownMenu } from "radix-ui";
import { ChevronDown, Table2 } from "lucide-react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { Button } from "@rodkisten/girassol/react";
export function TableTools({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => !!e?.isActive("table"),
  });
  if (!active) return null;
  const actions = [
    ["+ Linha", () => editor.chain().focus().addRowAfter().run()],
    ["+ Coluna", () => editor.chain().focus().addColumnAfter().run()],
    ["− Linha", () => editor.chain().focus().deleteRow().run()],
    ["− Coluna", () => editor.chain().focus().deleteColumn().run()],
    ["Cabeçalho", () => editor.chain().focus().toggleHeaderRow().run()],
    [
      "Excluir tabela",
      () => {
        if (confirm("Excluir tabela?"))
          editor.chain().focus().deleteTable().run();
      },
    ],
  ] as const;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button type="button" variant="ghost" size="sm" aria-label="Tabela">
          <Table2 className="size-4" />{" "}
          <span className="hidden sm:inline">Tabela</span>{" "}
          <ChevronDown className="size-3" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={5}
          className="z-[100] min-w-40 rounded-xl border border-border bg-card p-1 shadow-xl"
        >
          {actions.map(([label, run]) => (
            <DropdownMenu.Item
              key={label}
              onSelect={run}
              className="cursor-pointer rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
            >
              {label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
