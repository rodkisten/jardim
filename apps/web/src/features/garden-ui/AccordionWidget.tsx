import { Accordion } from 'radix-ui';
import { ChevronDown } from 'lucide-react';
import { type GardenBlock } from './schema';

import { MarkdownText, Frame } from './widget-shared';
export function AccordionWidget({ block }: { block: Extract<GardenBlock, { type: 'accordion' }> }) {
  return (
    <Frame>
      {!block.items.length && <p role="status" className="text-sm text-muted-foreground">Nenhum item neste bloco.</p>}
      <Accordion.Root type="multiple" className="garden-ui-list">
        {block.items.map((item, i) => (
          <Accordion.Item key={i} value={String(i)}>
            <Accordion.Header asChild>
              <div>
                <Accordion.Trigger className="garden-ui-accordion-trigger">
                  {item.title}
                  <ChevronDown size={16} aria-hidden="true" />
                </Accordion.Trigger>
              </div>
            </Accordion.Header>
            <Accordion.Content className="pb-3">
              <MarkdownText source={item.content} />
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </Frame>
  );
}
