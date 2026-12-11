import { GardenCollectionAdd, GardenCollectionControls } from './GardenCollectionControls';
import { EditableText } from './inline-editing';
import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function TableWidget({ block }: { block: Extract<GardenBlock, { type: 'table' }> }) {
  return (
    <Frame>
      <div className="garden-ui-scroll rounded-lg border border-border">
        <table className="garden-ui-table">
          <thead>
            <tr>
              {block.columns.map((column, i) => (
                <th scope="col" key={i}>
                  <EditableText path={`columns.${i}`} value={column} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}><EditableText path={`rows.${i}.${j}`} value={cell} /></td>
                ))}
                <td><GardenCollectionControls path="rows" items={block.rows} index={i} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <GardenCollectionAdd path="rows" items={block.rows} label="Adicionar linha" create={() => block.columns.map(() => "")} />
    </Frame>
  );
}
