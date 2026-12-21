import { musicSchemas } from "./music/schema";
import { z } from "zod";
import { OverviewPayload } from "./overview/schema";

const text = z.string().max(12000);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const title = text;
const number = z.number().finite();
const items = <T extends z.ZodType>(schema: T) => z.array(schema).max(100);
const https = z.url().refine((value) => new URL(value).protocol === "https:");
const common = { version: z.literal(1), id };
const field = z.discriminatedUnion("type", [
  z
    .object({
      id,
      type: z.literal("slider"),
      label: text,
      min: number,
      max: number,
      default: number,
    })
    .refine((f) => f.min < f.max && f.default >= f.min && f.default <= f.max),
  z.object({ id, type: z.literal("textarea"), label: text }),
  z.object({
    id,
    type: z.literal("select"),
    label: text,
    options: items(text).min(1),
  }),
]);
const metric = z
  .object({
    ...common,
    type: z.literal("metric"),
    title,
    unit: text.optional(),
    value: number.optional(),
    before: number.optional(),
    after: number.optional(),
  })
  .refine(
    (m) =>
      m.value !== undefined ||
      (m.before !== undefined && m.after !== undefined),
  );
const reflection = z.object({
  ...common,
  type: z.literal("reflection"),
  title: title.default("Reflexão"),
  content: text,
});
const childMetric = z.object({
  type: z.literal("metric"),
  title,
  unit: text.optional(),
  value: number,
});
const childReflection = z.object({
  type: z.literal("reflection"),
  title,
  content: text,
});
const grid = z.object({
  ...common,
  type: z.literal("grid"),
  columns: z.number().int().min(1).max(4),
  children: items(z.discriminatedUnion("type", [childMetric, childReflection])),
});
const unique = (values: { id: string }[]) =>
  new Set(values.map((v) => v.id)).size === values.length;

const link = z.object({ label: text, url: https });
export const projectStatuses = [
  "em andamento",
  "bloqueado",
  "aguardando",
  "concluído",
  "sem novidades",
] as const;
export const projectPriorities = ["P0", "P1", "P2", "P3"] as const;
const project = z.object({
  id,
  name: text,
  priority: z.enum(projectPriorities),
  status: z.enum(projectStatuses),
  description: text,
  details: text.optional(),
  links: items(link).max(12).optional(),
});

export const GardenBlock = z.discriminatedUnion("type", [
  z.object({
    ...common,
    type: z.literal("github"),
    kind: z.enum(["commit", "pull", "repository"]),
    url: https.refine((value) => {
      const url = new URL(value);
      return url.hostname === "github.com" && !url.port && !url.username && !url.password;
    }),
  }),
  ...musicSchemas,
  OverviewPayload.extend(common),
  z.object({
    ...common,
    type: z.literal("quiz"),
    title,
    questions: items(
      z
        .object({
          id,
          prompt: text,
          options: items(text).min(2).max(12),
          correctIndex: z.number().int().nonnegative(),
          explanation: text,
        })
        .refine((q) => q.correctIndex < q.options.length),
    )
      .min(1)
      .refine(unique),
  }),
  z.object({
    ...common,
    type: z.literal("study-card"),
    title,
    subtitle: text.optional(),
    content: text,
    image: z
      .object({ url: https, alt: text, caption: text.optional() })
      .optional(),
  }),
  z
    .object({
      ...common,
      type: z.literal("bible-reference"),
      book: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .max(80),
      chapter: z.number().int().min(1).max(150),
      verses: z
        .string()
        .regex(/^\d{1,3}(-\d{1,3})?$/)
        .optional(),
      edition: z.string().min(1).max(128).optional(),
      title: text.optional(),
    })
    .refine((b) => {
      if (!b.verses) return true;
      const [start, end = start] = b.verses.split("-").map(Number);
      return start > 0 && end >= start;
    }),
  z.object({
    ...common,
    type: z.literal("dashboard"),
    title,
    metrics: items(
      z.object({
        id,
        title,
        value: number,
        unit: text.optional(),
        change: number.optional(),
      }),
    )
      .min(1)
      .max(12)
      .refine(unique),
  }),
  z
    .object({
      ...common,
      type: z.literal("flowchart"),
      title,
      nodes: items(z.object({ id, label: text }))
        .min(1)
        .max(30)
        .refine(unique),
      edges: items(z.object({ from: id, to: id, label: text.optional() })),
    })
    .refine((b) =>
      b.edges.every(
        (edge) =>
          b.nodes.some((node) => node.id === edge.from) &&
          b.nodes.some((node) => node.id === edge.to),
      ),
    ),
  z.object({
    ...common,
    type: z.literal("calculator"),
    title,
    left: number,
    right: number,
    operation: z.enum(["add", "subtract", "multiply", "divide"]),
    unit: text.optional(),
  }),
  z.object({
    ...common,
    type: z.literal("timer"),
    title,
    seconds: number.int().min(1).max(86400),
  }),
  z.object({
    ...common,
    type: z.literal("pipeline"),
    title,
    steps: items(
      z.object({
        id,
        label: text,
        status: z.enum(["pending", "running", "success", "error"]),
        durationMs: number.nonnegative().optional(),
      }),
    )
      .min(1)
      .refine(unique),
  }),
  z.object({
    ...common,
    type: z.literal("flashcards"),
    title,
    cards: items(z.object({ id, question: text, answer: text }))
      .min(1)
      .refine(unique),
  }),
  z
    .object({
      ...common,
      type: z.literal("slider"),
      title,
      min: number,
      max: number,
      initial: number,
      step: number.positive(),
      unit: text.optional(),
    })
    .refine(
      (b) =>
        b.min < b.max &&
        Number.isFinite(b.max - b.min) &&
        b.initial >= b.min &&
        b.initial <= b.max &&
        b.step <= b.max - b.min,
    ),
  z.object({
    ...common,
    type: z.literal("terminal"),
    title,
    lines: items(
      z.object({
        level: z.enum(["info", "success", "warning", "error"]),
        message: text,
      }),
    ),
  }),
  z.object({
    ...common,
    type: z.literal("sparkline"),
    title,
    data: items(number).min(2),
    unit: text.optional(),
  }),
  z
    .object({
      ...common,
      type: z.literal("gauge"),
      title,
      value: number,
      max: number.positive(),
      unit: text.optional(),
    })
    .refine((b) => b.value >= 0 && b.value <= b.max),
  metric,
  reflection,
  grid,
  z.object({
    ...common,
    type: z.literal("project-board"),
    title,
    items: items(project).refine(unique),
  }),
  z.object({
    ...common,
    type: z.literal("links"),
    title,
    items: items(link).min(1),
  }),
  z.object({
    ...common,
    type: z.literal("diagram"),
    title,
    language: z.literal("mermaid"),
    content: text,
  }),
  z.object({
    ...common,
    type: z.literal("checklist"),
    title,
    items: items(z.object({ id, label: text, checked: z.boolean() })).refine(
      unique,
    ),
  }),
  z
    .object({
      ...common,
      type: z.literal("chart"),
      title,
      variant: z.enum(["bar", "line", "pie"]),
      data: items(z.object({ label: text, value: number })).min(1),
    })
    .refine(
      (b) =>
        b.variant !== "pie" ||
        (b.data.every((d) => d.value >= 0) && b.data.some((d) => d.value > 0)),
    ),
  z.object({
    ...common,
    type: z.literal("timeline"),
    items: items(
      z.object({
        date: z.string().min(1).max(100),
        title,
        description: text.optional(),
      }),
    ).min(1),
  }),
  z.object({
    ...common,
    type: z.literal("music"),
    title,
    artist: text,
    url: https,
  }),
  z.object({
    ...common,
    type: z.literal("project-status"),
    items: items(
      z.object({
        name: text,
        status: z.enum(["success", "warning", "pending", "error"]),
        description: text,
      }),
    ),
  }),
  z.object({
    ...common,
    type: z.literal("accordion"),
    items: items(z.object({ title, content: text })),
  }),
  z.object({
    ...common,
    type: z.literal("form"),
    title,
    fields: items(field).refine(unique),
    action: z.literal("save-local"),
  }),
  z.object({
    ...common,
    type: z.literal("calendar"),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    events: items(z.object({ date: z.iso.date(), title })),
  }),
  z
    .object({
      ...common,
      type: z.literal("progress"),
      title,
      value: number,
      max: number.positive(),
    })
    .refine((b) => b.value >= 0 && b.value <= b.max),
  z
    .object({
      ...common,
      type: z.literal("table"),
      columns: items(text).min(1).max(12),
      rows: items(items(text)),
    })
    .refine((b) => b.rows.every((r) => r.length === b.columns.length)),
  z.object({
    ...common,
    type: z.literal("gallery"),
    items: items(
      z.object({ alt: text, caption: text.optional(), url: https.optional() }),
    ),
  }),
  z.object({
    ...common,
    type: z.literal("tabs"),
    items: items(z.object({ label: text, content: text })).min(1),
  }),
  z.object({
    ...common,
    type: z.literal("callout"),
    variant: z.enum(["warning", "info", "success", "error"]),
    title,
    content: text,
  }),
  z.object({
    ...common,
    type: z.literal("code"),
    language: text,
    content: text,
  }),
  z
    .object({
      ...common,
      type: z.literal("counter"),
      title,
      initial: number.int(),
      min: number.int(),
      max: number.int(),
    })
    .refine((b) => b.min <= b.initial && b.initial <= b.max),
]);
export type GardenBlock = z.infer<typeof GardenBlock>;

export function parseGardenBlock(
  source: string,
): { ok: true; block: GardenBlock } | { ok: false; message: string } {
  if (source.length > 1000000)
    return { ok: false, message: "Bloco excede o limite de tamanho." };
  try {
    const raw = JSON.parse(source);
    if (raw?.type !== "overview" && source.length > 64000)
      return { ok: false, message: "Bloco excede o limite de tamanho." };
    const result = GardenBlock.safeParse(
      raw?.type === "overview"
        ? { ...raw, version: raw.version ?? 1, id: raw.id ?? "rodlog-overview" }
        : raw,
    );
    return result.success
      ? { ok: true, block: result.data }
      : {
          ok: false,
          message: result.error.issues
            .map((issue) => {
              if (issue.path[0] === "type" && issue.code === "invalid_union")
                return "Tipo de card não suportado.";
              if (issue.path[0] === "version")
                return "Versão do card não suportada.";
              const path = issue.path.join(".");
              return path
                ? `Campo inválido: ${path}.`
                : "Estrutura ou valores do card inválidos.";
            })
            .slice(0, 4)
            .join(" · "),
        };
  } catch {
    return { ok: false, message: "JSON inválido." };
  }
}
