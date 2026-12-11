import { GardenLinks } from './ProjectBoard';
import { GardenCollectionAdd, GardenCollectionControls } from './GardenCollectionControls';
import { EditableText, useGardenInline } from './inline-editing';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function LinksWidget({ block }: { block: Extract<GardenBlock, { type: 'links' }> }) {
  const editor = useGardenInline();
  if (editor) return (
    <Frame>
      {block.items.map((item, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border p-3">
          <GardenCollectionControls path="items" items={block.items} index={i} min={1} />
          <p><EditableText path={`items.${i}.label`} value={item.label} /></p>
          <p className="text-muted-foreground"><EditableText path={`items.${i}.url`} value={item.url ?? ''} /></p>
          
        </div>
      ))}
      <GardenCollectionAdd path="items" items={block.items} label="Adicionar link" create={() => ({ label: 'Novo link', url: 'https://example.com' })} />
    </Frame>
  );
  return (
    <Frame title={block.title}>
      <GardenLinks links={block.items} />
    </Frame>
  );
}
