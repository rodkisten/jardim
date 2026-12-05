import { Badge } from '../../components/ui/badge';
import { type GardenBlock } from './schema';

import { toneLabel, toneIcon, Frame } from './widget-shared';
export function ProjectStatusWidget({block}:{block:Extract<GardenBlock,{type:'project-status'}>}){
return (
        <Frame>
          <div className="garden-ui-list">
            {block.items.map((item, i) => {
              const Icon = toneIcon[item.status];
              return (
                <div
                  key={i}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold">{item.name}</div>
                    <div className="garden-ui-caption mt-1">{item.description}</div>
                  </div>
                  <Badge variant="outline" className="garden-ui-badge" data-tone={item.status}>
                    <Icon aria-hidden="true" />
                    {toneLabel[item.status]}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Frame>
      );

}
