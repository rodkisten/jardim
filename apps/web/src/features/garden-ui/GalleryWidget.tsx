import { collectionItemId } from "./collection-reorder";
import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import { ExternalLink, ImageIcon } from "lucide-react";
import { Button } from "../../components/ui/button";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import { EditableText, useGardenInline } from "./inline-editing";
import { type GardenBlock } from "./schema";

import { Frame } from "./widget-shared";
export function GalleryWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "gallery" }>;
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
                <EditableText path={`items.${i}.alt`} value={item.alt} />
              </p>
              <p className="text-muted-foreground">
                <EditableText
                  path={`items.${i}.caption`}
                  value={item.caption ?? ""}
                />
              </p>
              <p>
                <EditableText path={`items.${i}.url`} value={item.url ?? ""} />
              </p>
            </GardenSortableItem>
          ))}
        </GardenSortableCollection>
        <GardenCollectionAdd
          path="items"
          items={block.items}
          label="Adicionar imagem"
          create={() => ({ alt: "Nova imagem", caption: "" })}
        />
      </Frame>
    );
  return (
    <Frame>
      {block.items.map((item, i) => (
        <figure key={i} className="garden-ui-inset flex items-center gap-3 m-0">
          <div className="size-12 shrink-0 rounded-lg grid place-items-center bg-muted text-muted-foreground">
            <ImageIcon size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-medium">{item.alt}</div>
            {item.caption && (
              <figcaption className="garden-ui-caption">
                {item.caption}
              </figcaption>
            )}
          </div>
          {item.url && (
            <Button
              asChild
              variant="outline"
              size="icon"
              className="garden-ui-touch min-w-11"
            >
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={"Abrir imagem: " + item.alt}
              >
                <ExternalLink size={16} />
              </a>
            </Button>
          )}
        </figure>
      ))}
    </Frame>
  );
}
