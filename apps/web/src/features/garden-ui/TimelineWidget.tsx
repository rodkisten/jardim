import { formatDisplayDate } from '../../utils/display-date';
import { type GardenBlock } from './schema';

import { Frame, MarkdownText } from './widget-shared';
export function TimelineWidget({ block }: { block: Extract<GardenBlock, { type: 'timeline' }> }) {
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
                <time dateTime={item.date}>
                  {/^\d{4}-\d{2}-\d{2}$/.test(item.date) && Number.isFinite(Date.parse(item.date))
                    ? formatDisplayDate(item.date + 'T12:00:00Z', { mode: 'date', timeZone: 'UTC' })
                    : item.date}
                </time>
              </div>
              <div className="garden-ui-timeline-title">{item.title}</div>
              {item.description && item.description.trim() !== item.title.trim() && (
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
