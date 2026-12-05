import { ExternalLink, ImageIcon } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function GalleryWidget({block}:{block:Extract<GardenBlock,{type:'gallery'}>}){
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
                  <figcaption className="garden-ui-caption">{item.caption}</figcaption>
                )}
              </div>
              {item.url && (
                <Button asChild variant="outline" size="icon" className="garden-ui-touch min-w-11">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={'Abrir imagem: ' + item.alt}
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
