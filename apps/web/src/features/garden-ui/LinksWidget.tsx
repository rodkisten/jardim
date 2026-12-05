import { GardenLinks } from './ProjectBoard';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function LinksWidget({block}:{block:Extract<GardenBlock,{type:'links'}>}){
return (
        <Frame title={block.title}>
          <GardenLinks links={block.items} />
        </Frame>
      );

}
