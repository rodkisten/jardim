import { formatDisplayDate } from '../../utils/display-date';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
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
            <div className="min-w-0 pb-3 last:pb-0">
              <div className="garden-ui-caption">
                <time dateTime={item.date}>
                  {formatDisplayDate(item.date + 'T12:00:00Z', { mode: 'date', timeZone: 'UTC' })}
                </time>
              </div>
              <div className="font-medium">{item.title}</div>
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}
