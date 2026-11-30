import { reserveOracleRequest } from './oracle-usage';
import { generateOracle, type OracleBinding } from './oracle-core';
import { z } from '@rodkisten/jardim-contracts';
const Positions = z
  .array(
    z.object({
      name: z.enum([
        'Sol',
        'Lua',
        'Mercúrio',
        'Vênus',
        'Marte',
        'Júpiter',
        'Saturno',
        'Urano',
        'Netuno',
        'Plutão',
      ]),
      sign: z.enum([
        'Áries',
        'Touro',
        'Gêmeos',
        'Câncer',
        'Leão',
        'Virgem',
        'Libra',
        'Escorpião',
        'Sagitário',
        'Capricórnio',
        'Aquário',
        'Peixes',
      ]),
      degree: z.number().min(0).lt(30),
      retrograde: z.boolean(),
    }),
  )
  .length(10);
const Input = z.object({
  consent: z.literal(true),
  model: z.enum(['advanced', 'fast']).default('advanced'),
  positions: Positions,
  natal: Positions.optional(),
  instant: z.iso.datetime().optional(),
  instructions: z.string().max(3000).optional(),
  transits: z
    .array(
      z.object({
        transit: z.string().max(20),
        natal: z.string().max(20),
        aspect: z.enum(['Conjunção', 'Sextil', 'Quadratura', 'Trígono', 'Oposição']),
        deviation: z.number().min(0).max(8),
      }),
    )
    .max(20)
    .optional(),
  lunar: z
    .object({ phase: z.number().min(0).max(360), illumination: z.number().min(0).max(1) })
    .optional(),
});
export async function oracle(
  binding: OracleBinding,
  body: string,
  db: D1Database,
): Promise<Response> {
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return Response.json({ error: 'JSON inválido' }, { status: 400 });
  }
  const parsed = Input.safeParse(input);
  if (
    !parsed.success ||
    new Set(parsed.data.positions.map((p) => p.name)).size !== 10 ||
    (parsed.data.natal && new Set(parsed.data.natal.map((p) => p.name)).size !== 10)
  )
    return Response.json({ error: 'Posições inválidas' }, { status: 400 });
  if (!binding) return Response.json({ error: 'IA indisponível' }, { status: 503 });
  try {
    if (!(await reserveOracleRequest(db)))
      return Response.json({ error: 'Limite diário do Oráculo atingido' }, { status: 429 });
    return await generateOracle(
      binding,
      'astro',
      {
        current: parsed.data.positions,
        natal: parsed.data.natal,
        instant: parsed.data.instant,
        transits: parsed.data.transits,
        lunar: parsed.data.lunar,
      },
      parsed.data.model,
      parsed.data.instructions,
    );
  } catch {
    return Response.json({ error: 'IA indisponível' }, { status: 502 });
  }
}
