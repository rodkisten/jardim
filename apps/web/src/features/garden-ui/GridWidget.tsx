import { type GardenBlock } from './schema';

import { MarkdownText, Frame } from './widget-shared';
import { Metric } from './Metric';
export function GridWidget({block}:{block:Extract<GardenBlock,{type:'grid'}>}){
return (
        <div className="garden-ui-grid not-prose">
          <div className="garden-ui-grid-inner" data-columns={block.columns}>
            {block.children.map((child, i) =>
              child.type === 'metric' ? (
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
