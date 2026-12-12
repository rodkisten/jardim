import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/button";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import { collectionItemId } from "./collection-reorder";
import { EditableText, useGardenInline } from "./inline-editing";
import { type GardenBlock } from "./schema";
import { editTableColumns } from "./table-columns";
import { Frame } from "./widget-shared";

export function TableWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "table" }>;
}) {
  const editor = useGardenInline();
  const changeColumns = (action: Parameters<typeof editTableColumns>[2]) => {
    const next = editTableColumns(block.columns, block.rows, action);
    if (next) editor?.update("$tableColumns", next);
  };
  return (
    <Frame>
      <GardenSortableCollection path="rows" items={block.rows}>
        <div className="garden-ui-scroll rounded-lg border border-border">
          <table className="garden-ui-table">
            <thead>
              <tr>
                {block.columns.map((column, i) => (
                  <th scope="col" key={i}>
                    <EditableText path={`columns.${i}`} value={column} />
                    {editor && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          type="button"
                          className="size-8"
                          aria-label={`Mover coluna ${i + 1} para esquerda`}
                          disabled={i === 0}
                          onClick={() =>
                            changeColumns({ type: "move", from: i, to: i - 1 })
                          }
                        >
                          <ArrowLeft size={14} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          type="button"
                          className="size-8"
                          aria-label={`Mover coluna ${i + 1} para direita`}
                          disabled={i === block.columns.length - 1}
                          onClick={() =>
                            changeColumns({ type: "move", from: i, to: i + 1 })
                          }
                        >
                          <ArrowRight size={14} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          type="button"
                          className="size-8"
                          aria-label={`Remover coluna ${i + 1}`}
                          disabled={block.columns.length <= 1}
                          onClick={() =>
                            changeColumns({ type: "remove", index: i })
                          }
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    )}
                  </th>
                ))}
                {editor && <th scope="col">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <GardenSortableItem
                  as="tr"
                  key={collectionItemId(row, i)}
                  id={collectionItemId(row, i)}
                  actions={
                    <GardenCollectionControls
                      path="rows"
                      items={block.rows}
                      index={i}
                    />
                  }
                >
                  {row.map((cell, j) => (
                    <td key={j}>
                      <EditableText path={`rows.${i}.${j}`} value={cell} />
                    </td>
                  ))}
                </GardenSortableItem>
              ))}
            </tbody>
          </table>
        </div>
      </GardenSortableCollection>
      {editor && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={block.columns.length >= 12}
          onClick={() => changeColumns({ type: "add" })}
        >
          Adicionar coluna
        </Button>
      )}
      <GardenCollectionAdd
        path="rows"
        items={block.rows}
        label="Adicionar linha"
        create={() => block.columns.map(() => "")}
      />
    </Frame>
  );
}
