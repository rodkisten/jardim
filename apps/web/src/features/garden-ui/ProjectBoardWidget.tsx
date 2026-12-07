import { ProjectBoard } from './ProjectBoard';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function ProjectBoardWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: 'project-board' }>;
}) {
  return (
    <Frame title={block.title}>
      <ProjectBoard items={block.items} />
    </Frame>
  );
}
