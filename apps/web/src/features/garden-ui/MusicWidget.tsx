import { ExternalLink, Music2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function MusicWidget({block}:{block:Extract<GardenBlock,{type:'music'}>}){
return (
        <Frame>
          <div className="flex items-center gap-3 min-w-0">
            <div className="garden-ui-inset grid place-items-center size-12 shrink-0">
              <Music2 size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold break-words">{block.title}</div>
              <div className="garden-ui-caption">{block.artist}</div>
            </div>
            <Button asChild size="icon" variant="outline" className="garden-ui-touch min-w-11">
              <a
                href={block.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={'Abrir música: ' + block.title}
              >
                <ExternalLink size={16} />
              </a>
            </Button>
          </div>
        </Frame>
      );

}
