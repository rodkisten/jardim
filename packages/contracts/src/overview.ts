import { z } from "zod";

const count = z.number().int().nonnegative();
const duration = z.number().finite().nonnegative();
const status = z.enum(["passed", "failed", "unknown"]);
const counts = z.record(z.string(), count);
const records = z.array(z.record(z.string(), z.unknown())).max(256);
export const OverviewComponent = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("command-result"),
    status,
    duration_ms: duration,
    exit_code: z.number().int().nullable(),
    error: z.string().optional(),
  }),
  z.object({
    type: z.literal("metric-grid"),
    counts,
    tools: counts.optional(),
    total_events: count.optional(),
  }),
  z.object({
    type: z.literal("test-results"),
    counts,
    results: records.optional(),
  }),
  z.object({ type: z.literal("dependency-changes"), counts }),
  z.object({
    type: z.literal("security-audit"),
    summary: z.object({ total: count, breakdown: z.string().optional() }),
  }),
  z.object({ type: z.literal("build-steps"), events: records }),
  z.object({ type: z.literal("diagnostics"), events: records }),
  z.object({
    type: z.literal("stack-trace"),
    frames: z.array(z.string()).max(64),
  }),
  z.object({
    type: z.literal("duration-chart"),
    items: z
      .array(z.object({ label: z.string(), duration_ms: duration }))
      .max(128),
  }),
  z.object({
    type: z.literal("cache-stats"),
    hits: count.optional(),
    completed_uncached: count.optional(),
    observed_steps: count.optional(),
    metrics: counts.nullable().optional(),
  }),
  z.object({
    type: z.literal("log-viewer"),
    events: records,
    truncated: z.boolean(),
  }),
]);
export const OverviewPayload = z.object({
  type: z.literal("overview"),
  schema_version: z.literal(1),
  title: z.string().max(12000),
  status,
  components: z.array(OverviewComponent).max(32),
});
export type OverviewPayload = z.infer<typeof OverviewPayload>;
export type OverviewComponent = z.infer<typeof OverviewComponent>;
