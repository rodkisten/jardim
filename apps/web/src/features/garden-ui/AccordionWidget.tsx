import { collectionItemId } from "./collection-reorder";
import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import { Accordion } from "radix-ui";
import { ChevronDown } from "lucide-react";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import { EditableText, useGardenInline } from "./inline-editing";
import { type GardenBlock } from "./schema";

import { MarkdownText, Frame } from "./widget-shared";
export function AccordionWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "accordion" }>;
}) {
  const editor = useGardenInline();
  if (editor)
    return (
      <Frame>
        <GardenSortableCollection items={block.items} path="items">
          {block.items.map((item, i) => (
            <GardenSortableItem
              key={collectionItemId(item, i)}
              id={collectionItemId(item, i)}
              className="space-y-2 rounded-lg border border-border p-3"
            >
              <GardenCollectionControls
                path="items"
                items={block.items}
                index={i}
                min={0}
              />
              <p>
                <EditableText path={`items.${i}.title`} value={item.title} />
              </p>
              <p className="text-muted-foreground">
                <EditableText
                  path={`items.${i}.content`}
                  value={item.content ?? ""}
                />
              </p>
            </GardenSortableItem>
          ))}
        </GardenSortableCollection>
        <GardenCollectionAdd
          path="items"
          items={block.items}
          label="Adicionar seção"
          create={() => ({ title: "Nova seção", content: "" })}
        />
      </Frame>
    );
  return (
    <Frame>
      {!block.items.length && (
        <p role="status" className="text-sm text-muted-foreground">
          Nenhum item neste bloco.
        </p>
      )}
      <Accordion.Root type="multiple" className="garden-ui-list">
        {block.items.map((item, i) => (
          <Accordion.Item key={i} value={String(i)}>
            <Accordion.Header asChild>
              <div>
                <Accordion.Trigger className="garden-ui-accordion-trigger">
                  {item.title}
                  <ChevronDown size={16} aria-hidden="true" />
                </Accordion.Trigger>
              </div>
            </Accordion.Header>
            <Accordion.Content className="pb-3">
              <MarkdownText source={item.content} />
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </Frame>
  );
}
