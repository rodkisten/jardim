import { GardenCollectionAdd, GardenCollectionControls } from './GardenCollectionControls';
import { EditableText, useGardenInline } from './inline-editing';
import { formatDisplayDate } from '../../utils/display-date';
import { type GardenBlock } from './schema';

import { Frame, MarkdownText } from './widget-shared';
export function TimelineWidget({ block }: { block: Extract<GardenBlock, { type: 'timeline' }> }) {
  const editor = useGardenInline();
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
            <div className="garden-ui-timeline-event" data-last={i === block.items.length - 1}>
              <div className="garden-ui-timeline-date">
                {editor ? <EditableText path={`items.${i}.date`} value={item.date} /> : <time dateTime={item.date}>
                  {/^\d{4}-\d{2}-\d{2}$/.test(item.date) && Number.isFinite(Date.parse(item.date))
                    ? formatDisplayDate(item.date + 'T12:00:00Z', { mode: 'date', timeZone: 'UTC' })
                    : item.date}
                </time>}
              </div>
              <div className="garden-ui-timeline-title"><EditableText path={`items.${i}.title`} value={item.title} /></div>
              <GardenCollectionControls path="items" items={block.items} index={i} min={1} />
              {editor ? <EditableText path={`items.${i}.description`} value={item.description ?? ""} /> : item.description && item.description.trim() !== item.title.trim() && (
                <div className="garden-ui-timeline-description">
                  <MarkdownText source={item.description} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <GardenCollectionAdd path="items" items={block.items} label="Adicionar evento" create={() => ({ date: new Date().toISOString().slice(0, 10), title: 'Novo evento' })} />
    </Frame>
  );
}
