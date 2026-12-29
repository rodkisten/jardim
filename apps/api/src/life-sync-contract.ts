import {
  contextSchema,
  entrySchema,
  lifeAssetMetadata,
} from "@rodkisten/jardim-contracts/life";
import { z } from "@rodkisten/jardim-contracts";

export function validLifeMutation(value: {
  collection: string;
  id: string;
  mutationId?: string;
  deleted: boolean;
  payload: Record<string, unknown> | null;
}) {
  const schemas = {
    life_entries: entrySchema,
    life_contexts: contextSchema,
    life_assets: lifeAssetMetadata,
  };
  if (!Object.hasOwn(schemas, value.collection)) return true;
  if (!value.mutationId || !z.uuid().safeParse(value.id).success) return false;
  if (value.deleted) return value.payload === null;
  const schema = schemas[value.collection as keyof typeof schemas];
  const parsed = schema.safeParse(value.payload);
  return parsed.success && parsed.data.id === value.id;
}
