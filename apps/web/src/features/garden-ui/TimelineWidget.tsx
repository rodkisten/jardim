import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import { collectionItemId } from "./collection-reorder";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import { EditableText, useGardenInline } from "./inline-editing";
import { formatDisplayDate } from "../../utils/display-date";
import { type GardenBlock } from "./schema";

import { Frame, MarkdownText } from "./widget-shared";
export function TimelineWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "timeline" }>;
}) {
  const editor = useGardenInline();
  if (editor)
    return (
      <Frame>
        <GardenSortableCollection path="items" items={block.items}>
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
              <div className="garden-ui-timeline-date">
                <EditableText path={`items.${i}.date`} value={item.date} />
              </div>
              <div className="garden-ui-timeline-title">
                <EditableText path={`items.${i}.title`} value={item.title} />
              </div>
              <EditableText
                path={`items.${i}.description`}
                value={item.description ?? ""}
              />
            </GardenSortableItem>
          ))}
        </GardenSortableCollection>
        <GardenCollectionAdd
          path="items"
          items={block.items}
          label="Adicionar evento"
          create={() => ({
            date: new Date().toISOString().slice(0, 10),
            title: "Novo evento",
          })}
        />
      </Frame>
    );
  return (
    <Frame>
      <div className="garden-ui-timeline">
        {block.items.map((item, i) => (
          <div key={i} className="contents">
            <div
              className="garden-ui-timeline-marker"
              data-last={i === block.items.length - 1}
              aria-hidden="true"
            />
            <div
              className="garden-ui-timeline-event"
              data-last={i === block.items.length - 1}
            >
              <div className="garden-ui-timeline-date">
                <time dateTime={item.date}>
                  {/^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
                  Number.isFinite(Date.parse(item.date))
                    ? formatDisplayDate(item.date + "T12:00:00Z", {
                        mode: "date",
                        timeZone: "UTC",
                      })
                    : item.date}
                </time>
              </div>
              <div className="garden-ui-timeline-title">{item.title}</div>
              {item.description &&
                item.description.trim() !== item.title.trim() && (
                  <div className="garden-ui-timeline-description">
                    <MarkdownText source={item.description} />
                  </div>
                )}
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}
