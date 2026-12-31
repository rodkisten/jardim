import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { overlaps, temporalBounds } from "./life-intelligence";

export type ContextLinkAction = "add" | "remove";

export interface ContextLinkReviewSnapshot {
  source: LifeEntry;
  target: LifeEntry;
  context: LifeContext;
  action: ContextLinkAction;
}

export function connectionEvidence(source: LifeEntry, target: LifeEntry, contexts: LifeContext[]) {
  const left = new Set(source.contextIds ?? []);
  const right = new Set(target.contextIds ?? []);
  const nodes = contexts.filter((context) => left.has(context.id) || right.has(context.id))
    .map((context) => ({ context, source: left.has(context.id), target: right.has(context.id) }));
  const sourceBounds = temporalBounds(source.temporal);
  const targetBounds = temporalBounds(target.temporal);
  const temporal = sourceBounds && targetBounds
    ? overlaps(source.temporal, target.temporal) ? "overlap" as const : "separate" as const
    : "unknown" as const;
  return {
    nodes,
    shared: nodes.filter((node) => node.source && node.target),
    temporal,
  };
}

// Review only explicit context membership. A change does not confirm an event
// happened together and never creates a direct memory-to-memory edge.
export function reviewedContextIds(review: ContextLinkReviewSnapshot): string[] {
  const { source, target, context, action } = review;
  if (source.id === target.id || !(source.contextIds ?? []).includes(context.id))
    throw new Error("Vínculo de origem indisponível.");
  const ids = new Set(target.contextIds ?? []);
  if (action === "add") {
    if (ids.has(context.id)) throw new Error("Vínculo já existente.");
    ids.add(context.id);
  } else {
    if (!ids.delete(context.id)) throw new Error("Vínculo indisponível.");
  }
  return [...ids];
}
