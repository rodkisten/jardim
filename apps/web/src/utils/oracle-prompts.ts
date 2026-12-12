import Dexie, { type Table } from "dexie";
export type OracleFeature = "astro" | "faith";
export type OracleTone =
  | "reflexivo"
  | "poetico"
  | "tecnico"
  | "acolhedor"
  | "direto";
export const oracleTones: { value: OracleTone; label: string }[] = [
  { value: "reflexivo", label: "Reflexivo e profundo" },
  { value: "poetico", label: "Poético e contemplativo" },
  { value: "tecnico", label: "Técnico e analítico" },
  { value: "acolhedor", label: "Acolhedor e intimista" },
  { value: "direto", label: "Direto e objetivo" },
];
export type OraclePreferences = {
  feature: OracleFeature;
  text: string;
  tone: OracleTone;
  maxOutputTokens: number;
};
export const defaultOraclePreferences = (
  feature: OracleFeature,
): OraclePreferences => ({
  feature,
  text: "",
  tone: "reflexivo",
  maxOutputTokens: 2500,
});
class PromptDB extends Dexie {
  prompts!: Table<
    Pick<OraclePreferences, "feature" | "text"> &
      Partial<Pick<OraclePreferences, "tone" | "maxOutputTokens">>,
    OracleFeature
  >;
  constructor() {
    super("jardim-oracle-prompts");
    this.version(1).stores({ prompts: "feature" });
  }
}
export const promptDB = new PromptDB();
export async function oraclePreferences(
  feature: OracleFeature,
): Promise<OraclePreferences> {
  const row = await promptDB.prompts.get(feature);
  const defaults = defaultOraclePreferences(feature);
  if (!row) return defaults;
  return {
    feature,
    text: typeof row.text === "string" ? row.text.slice(0, 3000) : "",
    tone:
      row.tone && oracleTones.some((item) => item.value === row.tone)
        ? row.tone
        : defaults.tone,
    maxOutputTokens:
      typeof row.maxOutputTokens === "number" &&
      Number.isInteger(row.maxOutputTokens)
        ? Math.max(256, Math.min(8192, row.maxOutputTokens))
        : defaults.maxOutputTokens,
  };
}
export async function oraclePrompt(feature: OracleFeature) {
  return (await oraclePreferences(feature)).text;
}
