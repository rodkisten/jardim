import { ProjectBoard } from './ProjectBoard';
import { GardenCollectionAdd, GardenCollectionControls } from './GardenCollectionControls';
import { EditableText, useGardenInline } from './inline-editing';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function ProjectBoardWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: 'project-board' }>;
}) {
  const editor = useGardenInline();
  if (editor) return (
    <Frame>
      {block.items.map((item, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border p-3">
          <GardenCollectionControls path="items" items={block.items} index={i} min={0} />
          <p><EditableText path={`items.${i}.name`} value={item.name} /></p>
          <p className="text-muted-foreground"><EditableText path={`items.${i}.description`} value={item.description ?? ''} /></p>
          
        </div>
      ))}
      <GardenCollectionAdd path="items" items={block.items} label="Adicionar projeto" create={() => ({ id: crypto.randomUUID(), name: 'Novo projeto', description: '', priority: 'P2' as const, status: 'aguardando' as const })} />
    </Frame>
  );
  return (
    <Frame title={block.title}>
      <ProjectBoard items={block.items} />
    </Frame>
  );
}
