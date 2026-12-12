type DisplaySpan = {
  text: string;
  sequence: number;
  verse: number;
  part: string;
};

export function bibleDisplayMapping(span: DisplaySpan) {
  let chars = span.text.split("").map((char, offset) => ({ char, offset }));
  function remove(pattern: RegExp) {
    const text = chars.map((c) => c.char).join("");
    const ranges = [...text.matchAll(pattern)].map((m) => [
      m.index!,
      m.index! + m[0].length,
    ]);
    chars = chars.filter(
      (_, i) => !ranges.some(([start, end]) => i >= start! && i < end!),
    );
  }
  remove(/^[ \t]*A Bíblia de Jerusalém[ \t]*\r?$/gim);
  if (span.sequence === 0)
    remove(
      new RegExp("^\\s*" + span.verse + span.part + "(?=\\s|[^0-9])", "g"),
    );
  const output: { char: string; start: number; end: number }[] = [];
  for (const { char, offset } of chars) {
    const previous = output.at(-1);
    if (/\s/.test(char)) {
      if (!previous) continue;
      if (previous.char === " ") {
        previous.end = offset + 1;
        continue;
      }
      output.push({ char: " ", start: offset, end: offset + 1 });
    } else output.push({ char, start: offset, end: offset + 1 });
  }
  if (output.at(-1)?.char === " ") output.pop();
  return output;
}

export function bibleDisplayText(span: DisplaySpan) {
  return bibleDisplayMapping(span)
    .map((c) => c.char)
    .join("");
}
