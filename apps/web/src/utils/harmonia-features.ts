import { z } from 'zod';

export const acousticDimensions = [
  'bpm',
  'energy',
  'danceability',
  'valence',
  'acousticness',
  'instrumentalness',
  'liveness',
  'speechiness',
  'key',
  'mode',
  'loudness',
] as const;

export type AcousticDimension = (typeof acousticDimensions)[number];
export const acousticLabels: Record<AcousticDimension, string> = {
  bpm: 'BPM',
  energy: 'Energia',
  danceability: 'Dançabilidade',
  valence: 'Valência musical',
  acousticness: 'Acústica',
  instrumentalness: 'Instrumental',
  liveness: 'Ao vivo',
  speechiness: 'Fala',
  key: 'Tonalidade (semitom)',
  mode: 'Modo (0 menor, 1 maior)',
  loudness: 'Loudness (dB)',
};

export function validAcousticValue(dimension: AcousticDimension, value: number) {
  if (!Number.isFinite(value)) return false;
  switch (dimension) {
    case 'bpm':
      return value > 0 && value <= 500;
    case 'key':
      return Number.isInteger(value) && value >= 0 && value <= 11;
    case 'mode':
      return value === 0 || value === 1;
    case 'loudness':
      return value >= -100 && value <= 10;
    default:
      return value >= 0 && value <= 1;
  }
}

export const acousticFeatureSchema = z
  .object({
    trackId: z.string().min(1).max(300),
    dimension: z.enum(acousticDimensions),
    value: z.number().finite(),
    provider: z.string().trim().min(1).max(100),
    model: z.string().trim().min(1).max(120).optional(),
    method: z.enum(['analysis', 'catalog', 'inference', 'manual']),
    observedAt: z.iso.datetime({ offset: true }),
  })
  .strict()
  .refine((row) => validAcousticValue(row.dimension, row.value), {
    message: 'Valor acústico fora dos limites',
  });

export type AcousticFeature = z.infer<typeof acousticFeatureSchema>;
export type StoredAcousticFeature = AcousticFeature & { id: string };

export const acousticImportSchema = z
  .object({
    format: z.literal('jardim-harmonia'),
    version: z.literal(1),
    features: z.array(acousticFeatureSchema).max(5000),
  })
  .strict();

/** A provider/model/attribute owns its observation, not the entire track. */
export function acousticFeatureId(row: AcousticFeature) {
  return JSON.stringify([row.trackId, row.dimension, row.provider, row.model ?? null, row.method]);
}

export function manualFeature(
  trackId: string,
  dimension: AcousticDimension,
  value: number,
): AcousticFeature {
  return acousticFeatureSchema.parse({
    trackId,
    dimension,
    value,
    provider: 'manual',
    model: 'manual-v1',
    method: 'manual',
    observedAt: new Date().toISOString(),
  });
}

/** Prefer explicit user observations for display. Do not erase competing provenance. */
export function preferFeature(a: AcousticFeature, b: AcousticFeature) {
  return (
    Number(b.provider === 'manual') - Number(a.provider === 'manual') ||
    Number(b.method === 'manual') - Number(a.method === 'manual') ||
    Date.parse(b.observedAt) - Date.parse(a.observedAt) ||
    acousticFeatureId(a).localeCompare(acousticFeatureId(b))
  );
}
