import type { Editor } from "@tiptap/core";
import { Button } from "@rodkisten/girassol/react";
import { ArrowUp, ArrowDown, Copy, Trash2, MoreHorizontal } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { editBlock } from "../../../utils/block-operations";

export function BlockActions({ editor }: { editor: Editor }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Opções do bloco"
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          sideOffset={6}
          align="start"
          className="z-[100] min-w-44 rounded-xl border border-border bg-card p-1 shadow-xl"
        >
          {(
            [
              { action: "up", Icon: ArrowUp, label: "Mover acima" },
              { action: "down", Icon: ArrowDown, label: "Mover abaixo" },
              { action: "duplicate", Icon: Copy, label: "Duplicar bloco" },
              { action: "delete", Icon: Trash2, label: "Excluir bloco" },
            ] as const
          ).map(({ action, Icon, label }) => (
            <DropdownMenu.Item
              key={action}
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
              onSelect={() => {
                if (action !== "delete" || confirm("Excluir bloco?"))
                  editBlock(editor, action);
              }}
            >
              <Icon className="size-4" />
              {label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
