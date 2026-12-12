import { collectionItemId } from "./collection-reorder";
import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import {
  Tabs as ShadcnTabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "../../components/ui/tabs";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import { EditableText, useGardenInline } from "./inline-editing";
import { type GardenBlock } from "./schema";

import { MarkdownText, Frame } from "./widget-shared";
export function Tabs({
  block,
}: {
  block: Extract<GardenBlock, { type: "tabs" }>;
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
                min={1}
              />
              <p>
                <EditableText path={`items.${i}.label`} value={item.label} />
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
          label="Adicionar aba"
          create={() => ({ label: "Nova aba", content: "" })}
        />
      </Frame>
    );
  return (
    <Frame>
      <ShadcnTabs defaultValue="0" className="garden-ui-tabs">
        <div className="garden-ui-scroll p-0.5">
          <TabsList aria-label="Seções">
            {block.items.map((item, i) => (
              <TabsTrigger value={String(i)} key={i}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {block.items.map((item, i) => (
          <TabsContent key={i} value={String(i)}>
            <MarkdownText source={item.content} />
          </TabsContent>
        ))}
      </ShadcnTabs>
    </Frame>
  );
}
