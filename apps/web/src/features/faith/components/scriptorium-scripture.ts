import { scanScriptureReferences } from "../pages/scripture-scanner";
import type { EditorialBlock } from "./scriptorium-editorial";

export type ScriptureRun = { start: number; end: number; label?: string };

/** Keep references grouped even when a saved highlight splits their text. */
export function scriptureRuns(
  body: string,
  block: EditorialBlock,
): ScriptureRun[] {
  if (block.kind === "rule") return [{ start: block.start, end: block.end }];
  const runs: ScriptureRun[] = [];
  let cursor = block.start;
  for (const match of scanScriptureReferences(
    body.slice(block.start, block.end),
  )) {
    const start = block.start + match.start;
    const end = block.start + match.end;
    if (cursor < start) runs.push({ start: cursor, end: start });
    runs.push({ start, end, label: match.label });
    cursor = end;
  }
  if (cursor < block.end) runs.push({ start: cursor, end: block.end });
  return runs;
}

export function runOffsets(run: ScriptureRun, boundaries: readonly number[]) {
  return [
    run.start,
    ...boundaries.filter((offset) => offset > run.start && offset < run.end),
    run.end,
  ];
}
