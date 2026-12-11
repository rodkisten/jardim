export function editTableColumns(columns: string[], rows: string[][], action: { type: 'add' } | { type: 'remove'; index: number }) {
  if (action.type === 'add') {
    if (columns.length >= 12) return null;
    return { columns: [...columns, 'Nova coluna'], rows: rows.map(row => [...row, '']) };
  }
  if (columns.length <= 1 || action.index < 0 || action.index >= columns.length) return null;
  return { columns: columns.filter((_, i) => i !== action.index), rows: rows.map(row => row.filter((_, i) => i !== action.index)) };
}
