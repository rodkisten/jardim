type Row = Record<string, unknown>;
export function filterTests(
  rows: Row[],
  query: string,
  status: string,
  sort: string,
) {
  const q = query.trim().toLowerCase();
  const result = rows.filter(
    (row) =>
      (status === "all" ||
        (status === "passed" && row.passed === true) ||
        (status === "failed" && row.passed === false)) &&
      (!q ||
        [row.source, row.name, row.expected, row.group].some(
          (value) =>
            typeof value === "string" && value.toLowerCase().includes(q),
        )),
  );
  if (sort === "slow" || sort === "fast")
    result.sort((a, b) => {
      const x = typeof a.ms === "number" ? a.ms : null,
        y = typeof b.ms === "number" ? b.ms : null;
      if (x === null) return y === null ? 0 : 1;
      if (y === null) return -1;
      return sort === "slow" ? y - x : x - y;
    });
  return result;
}
export function filterLogs(rows: Row[], query: string, level: string) {
  const q = query.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (level === "all" || row.level === level) &&
      (!q ||
        String(row.text ?? "")
          .toLowerCase()
          .includes(q)),
  );
}
