import { GardenCollectionAdd, GardenCollectionControls } from './GardenCollectionControls';
import { EditableText, useGardenInline } from './inline-editing';
import { type GardenBlock } from './schema';

import { editTableColumns } from './table-columns';
import { Frame } from './widget-shared';
export function TableWidget({ block }: { block: Extract<GardenBlock, { type: 'table' }> }) {
  const editor = useGardenInline();
  const changeColumns = (action: Parameters<typeof editTableColumns>[2]) => {
    const next = editTableColumns(block.columns, block.rows, action);
    if (next) editor?.update('$tableColumns', next);
  };
  return (
    <Frame>
      <div className="garden-ui-scroll rounded-lg border border-border">
        <table className="garden-ui-table">
          <thead>
            <tr>
              {block.columns.map((column, i) => (
                <th scope="col" key={i}>
                  <EditableText path={`columns.${i}`} value={column} />
                  {editor && <button type="button" aria-label={`Remover coluna ${i + 1}`} disabled={block.columns.length <= 1} onClick={() => changeColumns({ type: 'remove', index: i })}>×</button>}
                </th>
              ))}
              {editor && <th scope="col">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}><EditableText path={`rows.${i}.${j}`} value={cell} /></td>
                ))}
                {editor && <td><GardenCollectionControls path="rows" items={block.rows} index={i} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editor && <button type="button" disabled={block.columns.length >= 12} onClick={() => changeColumns({ type: 'add' })}>Adicionar coluna</button>}
      <GardenCollectionAdd path="rows" items={block.rows} label="Adicionar linha" create={() => block.columns.map(() => "")} />
    </Frame>
  );
}
