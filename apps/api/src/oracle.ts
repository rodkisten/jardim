import { reserveOracleRequest } from "./oracle-usage";
import { generateOracle, type OracleBinding } from "./oracle-core";
import { z } from "@rodkisten/jardim-contracts";
const Positions = z
  .array(
    z.object({
      name: z.enum([
        "Sol",
        "Lua",
        "Mercúrio",
        "Vênus",
        "Marte",
        "Júpiter",
        "Saturno",
        "Urano",
        "Netuno",
        "Plutão",
      ]),
      sign: z.enum([
        "Áries",
        "Touro",
        "Gêmeos",
        "Câncer",
        "Leão",
        "Virgem",
        "Libra",
        "Escorpião",
        "Sagitário",
        "Capricórnio",
        "Aquário",
        "Peixes",
      ]),
      degree: z.number().min(0).lt(30),
      retrograde: z.boolean(),
    }),
  )
  .length(10);
const Input = z.object({
  consent: z.literal(true),
  model: z.enum(["advanced", "fast"]).default("advanced"),
  positions: Positions,
  natal: Positions.optional(),
  natalDetails: z
    .object({
      system: z.enum(["equal", "whole"]),
      planets: z
        .array(
          z.object({
            name: z.string().max(20),
            element: z.enum(["Fogo", "Terra", "Ar", "Água"]),
            modality: z.enum(["Cardinal", "Fixa", "Mutável"]),
            house: z.number().int().min(1).max(12).optional(),
          }),
        )
        .length(10),
      axes: z
        .object({
          asc: z.number().min(0).lt(360),
          mc: z.number().min(0).lt(360),
          desc: z.number().min(0).lt(360),
          ic: z.number().min(0).lt(360),
          cusps: z.array(z.number().min(0).lt(360)).length(12),
        })
        .optional(),
      aspects: z
        .array(
          z.object({
            a: z.string().max(20),
            b: z.string().max(20),
            name: z.enum([
              "Conjunção",
              "Sextil",
              "Quadratura",
              "Trígono",
              "Oposição",
            ]),
            deviation: z.number().min(0).max(8),
          }),
        )
        .max(45),
      elements: z
        .array(
          z.object({
            name: z.enum(["Fogo", "Terra", "Ar", "Água"]),
            count: z.number().int().min(0).max(10),
          }),
        )
        .length(4),
      modalities: z
        .array(
          z.object({
            name: z.enum(["Cardinal", "Fixa", "Mutável"]),
            count: z.number().int().min(0).max(10),
          }),
        )
        .length(3),
    })
    .optional(),
  focus: z
    .object({
      kind: z.enum([
        "planet",
        "sign",
        "house",
        "aspect",
        "element",
        "modality",
        "axis",
        "overview",
      ]),
      label: z.string().min(1).max(100),
    })
    .optional(),
  instant: z.iso.datetime().optional(),
  instructions: z.string().max(3000).optional(),
  tone: z
    .enum(["reflexivo", "poetico", "tecnico", "acolhedor", "direto"])
    .default("reflexivo"),
  maxOutputTokens: z.number().int().min(256).max(8192).default(2500),
  transits: z
    .array(
      z.object({
        transit: z.string().max(20),
        natal: z.string().max(20),
        aspect: z.enum([
          "Conjunção",
          "Sextil",
          "Quadratura",
          "Trígono",
          "Oposição",
        ]),
        deviation: z.number().min(0).max(8),
      }),
    )
    .max(20)
    .optional(),
  lunar: z
    .object({
      phase: z.number().min(0).max(360),
      illumination: z.number().min(0).max(1),
    })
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
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = Input.safeParse(input);
  if (
    !parsed.success ||
    new Set(parsed.data.positions.map((p) => p.name)).size !== 10 ||
    (parsed.data.natal &&
      new Set(parsed.data.natal.map((p) => p.name)).size !== 10)
  )
    return Response.json({ error: "Posições inválidas" }, { status: 400 });
  if (!binding)
    return Response.json({ error: "IA indisponível" }, { status: 503 });
  try {
    if (!(await reserveOracleRequest(db)))
      return Response.json(
        { error: "Limite diário do Oráculo atingido" },
        { status: 429 },
      );
    return await generateOracle(
      binding,
      "astro",
      {
        current: parsed.data.positions,
        natal: parsed.data.natal,
        natalDetails: parsed.data.natalDetails,
        focus: parsed.data.focus,
        instant: parsed.data.instant,
        transits: parsed.data.transits,
        lunar: parsed.data.lunar,
      },
      parsed.data.model,
      parsed.data.instructions,
      parsed.data.tone,
      parsed.data.maxOutputTokens,
    );
  } catch {
    return Response.json({ error: "IA indisponível" }, { status: 502 });
  }
}
