import { Badge } from '../../components/ui/badge';
import { Progress } from '../../components/ui/progress';
import { type GardenBlock } from './schema';

import { format, Frame } from './widget-shared';
export function ProgressWidget({block}:{block:Extract<GardenBlock,{type:'progress'}>}){
      const percentage = (block.value / block.max) * 100;
      return (
        <Frame title={block.title}>
          <div className="flex items-baseline justify-between gap-2">
            <div className="garden-ui-kpi">
              {format(block.value)} <span className="garden-ui-caption">/ {format(block.max)}</span>
            </div>
            <Badge variant="secondary">{format(percentage)}%</Badge>
          </div>
          <Progress aria-label={block.title} value={percentage} />
        </Frame>
      );
}
