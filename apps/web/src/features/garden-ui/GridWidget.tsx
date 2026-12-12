import { collectionItemId } from "./collection-reorder";
import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import {
  EditableText,
  EditableNumber,
  useGardenInline,
} from "./inline-editing";
import { type GardenBlock } from "./schema";

import { MarkdownText, Frame } from "./widget-shared";
import { Metric } from "./Metric";
export function GridWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "grid" }>;
}) {
  const editor = useGardenInline();
  if (editor)
    return (
      <div className="space-y-2">
        <GardenSortableCollection items={block.children} path="children">
          {block.children.map((child, i) => (
            <GardenSortableItem
              key={collectionItemId(child, i)}
              id={collectionItemId(child, i)}
              className="space-y-2 rounded-lg border border-border p-3"
            >
              <GardenCollectionControls
                path="children"
                items={block.children}
                index={i}
              />
              <EditableText path={`children.${i}.title`} value={child.title} />
              {child.type === "metric" ? (
                <div>
                  <EditableNumber
                    path={`children.${i}.value`}
                    value={child.value}
                  />
                  <EditableText
                    path={`children.${i}.unit`}
                    value={child.unit ?? ""}
                  />
                </div>
              ) : (
                <EditableText
                  path={`children.${i}.content`}
                  value={child.content}
                />
              )}
            </GardenSortableItem>
          ))}
        </GardenSortableCollection>
        <GardenCollectionAdd
          path="children"
          items={block.children}
          label="Adicionar métrica"
          create={() => ({
            type: "metric" as const,
            title: "Nova métrica",
            value: 0,
          })}
        />
        <GardenCollectionAdd
          path="children"
          items={block.children}
          label="Adicionar reflexão"
          create={() => ({
            type: "reflection" as const,
            title: "Nova reflexão",
            content: "",
          })}
        />
      </div>
    );
  return (
    <div className="garden-ui-grid not-prose">
      <div className="garden-ui-grid-inner" data-columns={block.columns}>
        {block.children.map((child, i) =>
          child.type === "metric" ? (
            <Metric key={i} block={child} />
          ) : (
            <Frame key={i} title={child.title}>
              <MarkdownText source={child.content} />
            </Frame>
          ),
        )}
      </div>
    </div>
  );
}
