import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import { ProjectBoard } from "./ProjectBoard";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import { EditableText, useGardenInline } from "./inline-editing";
import { projectPriorities, projectStatuses, type GardenBlock } from "./schema";

import { Frame } from "./widget-shared";
export function ProjectBoardWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "project-board" }>;
}) {
  const editor = useGardenInline();
  if (editor)
    return (
      <Frame>
        <GardenSortableCollection items={block.items} path="items">
          {block.items.map((item, i) => (
            <GardenSortableItem
              key={item.id}
              id={item.id}
              className="min-w-0 space-y-2 rounded-lg border border-border p-3"
            >
              <GardenCollectionControls
                path="items"
                items={block.items}
                index={i}
                min={0}
              />
              <p>
                <EditableText path={`items.${i}.name`} value={item.name} />
              </p>
              <p className="text-muted-foreground">
                <EditableText
                  path={`items.${i}.description`}
                  value={item.description ?? ""}
                />
              </p>
              <div className="flex min-w-0 flex-wrap gap-2">
                <select
                  aria-label="Prioridade"
                  className="min-w-0 max-w-full"
                  value={item.priority}
                  onChange={(event) =>
                    editor.update(
                      `items.${i}.priority`,
                      event.currentTarget.value,
                    )
                  }
                >
                  {projectPriorities.map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </select>
                <select
                  aria-label="Status"
                  className="min-w-0 max-w-full"
                  value={item.status}
                  onChange={(event) =>
                    editor.update(
                      `items.${i}.status`,
                      event.currentTarget.value,
                    )
                  }
                >
                  {projectStatuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </div>
            </GardenSortableItem>
          ))}
        </GardenSortableCollection>
        <GardenCollectionAdd
          path="items"
          items={block.items}
          label="Adicionar projeto"
          create={() => ({
            id: crypto.randomUUID(),
            name: "Novo projeto",
            description: "",
            priority: "P2" as const,
            status: "aguardando" as const,
          })}
        />
      </Frame>
    );
  return (
    <Frame title={block.title}>
      <ProjectBoard items={block.items} />
    </Frame>
  );
}
