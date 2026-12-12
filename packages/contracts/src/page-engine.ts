import { z } from "zod";

export const PAGE_SCHEMA_VERSION = 1;
export const PageId = z.string().uuid();
export const BlockId = z.string().regex(/^[a-zA-Z0-9_:-]{1,160}$/);
export const BlockLayout = z
  .object({ span: z.enum(["full", "half"]).optional() })
  .strict();

const blockFields = {
  id: BlockId,
  type: z.string().regex(/^[a-z][a-z0-9.-]{0,79}$/),
  version: z.number().int().positive(),
  props: z.record(z.string(), z.json()),
  layout: BlockLayout.optional(),
};

export type BlockInstance = z.infer<z.ZodObject<typeof blockFields>> & {
  children?: BlockInstance[];
};

export const BlockInstance: z.ZodType<BlockInstance> = z.lazy(() =>
  z
    .object({ ...blockFields, children: z.array(BlockInstance).optional() })
    .strict(),
);

export const Page = z
  .object({
    schemaVersion: z.literal(PAGE_SCHEMA_VERSION),
    id: PageId,
    kind: z.enum(["system", "document", "custom"]),
    title: z.string().max(160).optional(),
    slug: z.string().min(1).max(160),
    blocks: z.array(BlockInstance),
    legacy: z
      .object({ kind: z.literal("rich-document"), contentPresent: z.boolean() })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((page, ctx) => {
    const seen = new Set<string>();
    const pending = [...page.blocks];
    while (pending.length) {
      const block = pending.pop()!;
      if (seen.has(block.id)) {
        ctx.addIssue({
          code: "custom",
          message: "Duplicate block identity",
          path: ["blocks"],
        });
        return;
      }
      seen.add(block.id);
      if (block.children) pending.push(...block.children);
    }
  });

export type Page = z.infer<typeof Page>;
