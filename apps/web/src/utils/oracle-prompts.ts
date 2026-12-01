import Dexie, { type Table } from 'dexie';
export type OracleFeature = 'astro' | 'faith';
class PromptDB extends Dexie {
  prompts!: Table<{ feature: OracleFeature; text: string }, OracleFeature>;
  constructor() {
    super('jardim-oracle-prompts');
    this.version(1).stores({ prompts: 'feature' });
  }
}
export const promptDB = new PromptDB();
export async function oraclePrompt(feature: OracleFeature) {
  return (await promptDB.prompts.get(feature))?.text ?? '';
}
