import { z } from "@rodkisten/jardim-contracts";
import { text, validDate, type FaithData } from "../../../utils/faith";

export const missalSectionIds = [
  "initial",
  "word",
  "eucharist",
  "communion",
  "final",
] as const;
export type MissalSection = (typeof missalSectionIds)[number];

export const missalSections = [
  {
    id: "initial",
    title: "Ritos iniciais",
    outline: [
      "Entrada",
      "Saudação",
      "Ato penitencial",
      "Kyrie",
      "Glória, quando previsto",
      "Coleta",
    ],
    study:
      "A assembleia se reúne, prepara-se para escutar a Palavra e volta-se a Deus em oração. A forma dos ritos varia conforme a celebração.",
    catechism: "1348",
  },
  {
    id: "word",
    title: "Liturgia da Palavra",
    outline: [
      "Leituras e salmo",
      "Aclamação e Evangelho",
      "Homilia",
      "Profissão de fé, quando prevista",
      "Oração universal",
    ],
    study:
      "Escutamos a Escritura proclamada e respondemos com fé e intercessão. A Palavra ilumina o mistério celebrado na Eucaristia.",
    catechism: "1349",
  },
  {
    id: "eucharist",
    title: "Liturgia Eucarística",
    outline: [
      "Preparação dos dons",
      "Oração sobre as oferendas",
      "Prefácio e Santo",
      "Oração eucarística",
      "Doxologia e Amém",
    ],
    study:
      "A Igreja rende graças ao Pai por Cristo, invoca o Espírito Santo, faz memória do mistério pascal e oferece intercessões.",
    catechism: "1350–1354",
  },
  {
    id: "communion",
    title: "Rito da Comunhão",
    outline: [
      "Pai-Nosso",
      "Rito da paz",
      "Fração do pão",
      "Comunhão",
      "Oração depois da comunhão",
    ],
    study:
      "A comunhão sacramental nos une a Cristo. Este rito integra a Liturgia Eucarística; foi separado aqui apenas para facilitar a navegação.",
    catechism: "1355",
  },
  {
    id: "final",
    title: "Ritos finais",
    outline: ["Bênção", "Despedida"],
    study:
      "A celebração termina com o envio dos fiéis para viverem e testemunharem aquilo que celebraram.",
    catechism: "1332",
  },
] as const satisfies ReadonlyArray<{
  id: MissalSection;
  title: string;
  outline: readonly string[];
  study: string;
  catechism: string;
}>;

const nonEmpty = (max: number) => z.string().trim().min(1).max(max);
const entrySchema = z
  .object({
    id: nonEmpty(120),
    section: z.enum(missalSectionIds),
    kind: z.enum(["prayer", "response", "rubric", "chant"]),
    title: nonEmpty(200),
    text: nonEmpty(24000),
    date: z.string().refine(validDate).optional(),
    option: nonEmpty(120).optional(),
    page: nonEmpty(50).optional(),
  })
  .strict();

export const missalEditionSchema = z
  .object({
    version: z.literal(1),
    title: nonEmpty(200),
    edition: nonEmpty(200),
    locale: z.enum(["pt-BR", "la"]),
    attribution: nonEmpty(500),
    rights: nonEmpty(500),
    entries: z.array(entrySchema).min(1).max(20000),
  })
  .strict()
  .refine(
    (edition) =>
      new Set(edition.entries.map((entry) => entry.id)).size ===
      edition.entries.length,
    { message: "Os identificadores dos textos precisam ser únicos." },
  )
  .refine(
    (edition) =>
      edition.entries.every(
        (entry) => !entry.option || entry.section === "eucharist",
      ),
    {
      message:
        "As opções de oração eucarística pertencem à Liturgia Eucarística.",
    },
  );
export type MissalEdition = z.infer<typeof missalEditionSchema>;
export type MissalEntry = z.infer<typeof entrySchema>;
export const maxMissalBytes = 12 * 1024 * 1024;

export function parseMissalEdition(raw: string): MissalEdition {
  if (new TextEncoder().encode(raw).byteLength > maxMissalBytes)
    throw new Error("O arquivo ultrapassa 12 MB.");
  return missalEditionSchema.parse(JSON.parse(raw));
}

export function missalEntries(
  edition: MissalEdition | undefined,
  section: MissalSection,
  date: string,
  option?: string,
): MissalEntry[] {
  return (edition?.entries ?? []).filter(
    (entry) =>
      entry.section === section &&
      (!entry.date || entry.date === date) &&
      (!entry.option || entry.option === option),
  );
}

export function missalOptions(
  edition: MissalEdition | undefined,
  date: string,
) {
  return [
    ...new Set(
      (edition?.entries ?? []).flatMap((entry) =>
        entry.section === "eucharist" &&
        (!entry.date || entry.date === date) &&
        entry.option
          ? [entry.option]
          : [],
      ),
    ),
  ];
}

const properFields = [
  ["initial", "antiphons", "entrada", "Antífona de entrada"],
  ["initial", "prayers", "coleta", "Coleta"],
  ["eucharist", "prayers", "oferendas", "Oração sobre as oferendas"],
  ["communion", "antiphons", "comunhao", "Antífona da comunhão"],
  ["communion", "prayers", "comunhao", "Oração depois da comunhão"],
] as const;

/** The calendar feed is supplementary, not a certified Missal edition. Never reuse another day's proper. */
export function dailyProper(
  data: FaithData | undefined,
  date: string,
  section: MissalSection,
) {
  if (data?.date !== date || data.calendar.status !== "available") return [];
  return properFields.flatMap(([target, group, key, title]) => {
    if (section !== target) return [];
    const value = data.calendar[group];
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const content = text((value as Record<string, unknown>)[key]).trim();
    return content ? [{ title, content }] : [];
  });
}

export function missalProvider(data: FaithData | undefined, date: string) {
  if (data?.date !== date) return undefined;
  try {
    const source = new URL(text(data.calendar.source));
    return source.protocol === "https:" &&
      source.hostname === "liturgia.up.railway.app"
      ? source.href
      : undefined;
  } catch {
    return undefined;
  }
}
