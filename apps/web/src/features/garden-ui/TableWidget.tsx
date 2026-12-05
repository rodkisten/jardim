import { type GardenBlock } from './schema';

import { Frame } from './widget-shared';
export function TableWidget({block}:{block:Extract<GardenBlock,{type:'table'}>}){
return (
        <Frame>
          <div className="garden-ui-scroll rounded-lg border border-border">
            <table className="garden-ui-table">
              <thead>
                <tr>
                  {block.columns.map((column, i) => (
                    <th scope="col" key={i}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Frame>
      );

}
