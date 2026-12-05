import { Tabs as ShadcnTabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { type GardenBlock } from './schema';

import { MarkdownText, Frame } from './widget-shared';
export function Tabs({ block }: { block: Extract<GardenBlock, { type: 'tabs' }> }) {
  return (
    <Frame>
      <ShadcnTabs defaultValue="0" className="garden-ui-tabs">
        <div className="garden-ui-scroll p-0.5">
          <TabsList aria-label="Seções">
            {block.items.map((item, i) => (
              <TabsTrigger value={String(i)} key={i}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {block.items.map((item, i) => (
          <TabsContent key={i} value={String(i)}>
            <MarkdownText source={item.content} />
          </TabsContent>
        ))}
      </ShadcnTabs>
    </Frame>
  );
}
