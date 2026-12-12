/** Parse RFC 4180-style CSV, including quoted newlines and escaped quotes. */
export function* readCsv(source: string): Generator<Record<string, string>> {
  const input = source.replace(/^\uFEFF/, "");
  let headers: string[] | undefined;
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i <= input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === undefined) throw new Error("Unterminated CSV quote");
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
      continue;
    }
    if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r" || char === undefined) {
      if (char === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(Boolean)) {
        if (!headers) headers = row;
        else if (row.length === headers.length) {
          yield Object.fromEntries(
            headers.map((key, index) => [key, row[index] ?? ""]),
          );
        } else throw new Error("Invalid CSV column count");
      }
      row = [];
      field = "";
    } else field += char;
  }
}
